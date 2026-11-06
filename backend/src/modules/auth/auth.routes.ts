import type { FastifyPluginAsync, FastifyReply } from "fastify";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { ObjectId } from "mongodb";
import { compare, hash } from "bcryptjs";
import { z } from "zod";

import { env } from "../../config/env.js";
import {
  createSessionToken,
  getMongoDatabase,
  hashSessionToken,
  isMongoConfigured,
  sessionsCollection,
  usersCollection,
  type DeliveryAddressDocument,
  type UserDocument,
} from "../../db/mongodb.js";
import { getSessionUser, legacySessionCookieName, sessionCookieName } from "./auth.session.js";

const emailSchema = z.string().trim().toLowerCase().email().max(254);
const passwordSchema = z.string().min(8).max(128);
const indianMobilePattern = /^(?:\+?91[\s-]?)?[6-9]\d{9}$/;
const requiredPhoneSchema = z.string().trim().max(20).regex(indianMobilePattern, "Enter a valid Indian mobile number.");

const signupSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: emailSchema,
  phone: requiredPhoneSchema,
  password: passwordSchema,
});

const loginSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});

const phoneSchema = z.string().trim().max(20).refine(
  (value) => value === "" || indianMobilePattern.test(value),
  "Enter a valid Indian mobile number.",
);

const deliveryAddressSchema = z.object({
  id: z.string().trim().min(1).max(80),
  label: z.enum(["Home", "Work", "Other"]).default("Other"),
  recipient: z.string().trim().min(2).max(80),
  phone: requiredPhoneSchema,
  line1: z.string().trim().min(3).max(120),
  line2: z.string().trim().max(120),
  city: z.string().trim().min(2).max(60),
  state: z.string().trim().min(2).max(60),
  pincode: z.string().trim().regex(/^\d{6}$/, "Enter a 6-digit PIN code."),
  landmark: z.string().trim().max(80),
  isDefault: z.boolean(),
});

const profileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: phoneSchema,
  addresses: z.array(deliveryAddressSchema).max(10),
}).superRefine(({ addresses }, context) => {
  const ids = new Set<string>();
  for (const address of addresses) {
    if (ids.has(address.id)) {
      context.addIssue({ code: z.ZodIssueCode.custom, message: "Address IDs must be unique.", path: ["addresses"] });
      return;
    }
    ids.add(address.id);
  }
});

const googleProfileSchema = z.object({
  sub: z.string().min(1),
  email: emailSchema,
  email_verified: z.boolean(),
  name: z.string().nullable().optional(),
});

const googleStateCookieName = "kora_google_state";
const googleVerifierCookieName = "kora_google_verifier";
const googleReturnToCookieName = "kora_google_return_to";
const legacyGoogleStateCookieName = "form_google_state";
const legacyGoogleVerifierCookieName = "form_google_verifier";
const legacyGoogleReturnToCookieName = "form_google_return_to";
const googleOAuthCookieMaxAge = 10 * 60;

const sessionMaxAge = env.SESSION_TTL_DAYS * 24 * 60 * 60;

function publicUser(user: UserDocument) {
  return {
    id: user._id.toHexString(),
    name: user.name,
    email: user.email,
    phone: user.phone ?? "",
    createdAt: user.createdAt.toISOString(),
  };
}

function authError(reply: FastifyReply, code: string, message: string, statusCode = 503) {
  return reply.code(statusCode).send({ error: { code, message } });
}

function setSessionCookie(reply: FastifyReply, token: string) {
  reply.setCookie(sessionCookieName, token, {
    httpOnly: true,
    secure: env.NODE_ENV === "production" || env.COOKIE_SAME_SITE === "none",
    sameSite: env.COOKIE_SAME_SITE,
    maxAge: sessionMaxAge,
    path: "/",
  });
}

function clearSessionCookie(reply: FastifyReply) {
  reply.clearCookie(sessionCookieName, { path: "/" });
  if (legacySessionCookieName !== sessionCookieName) reply.clearCookie(legacySessionCookieName, { path: "/" });
}

function isGoogleOAuthConfigured() {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.GOOGLE_REDIRECT_URI);
}

function oauthCookieOptions() {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax" as const,
    maxAge: googleOAuthCookieMaxAge,
    path: "/",
  };
}

function clearGoogleOAuthCookies(reply: FastifyReply) {
  reply.clearCookie(googleStateCookieName, { path: "/" });
  reply.clearCookie(googleVerifierCookieName, { path: "/" });
  reply.clearCookie(googleReturnToCookieName, { path: "/" });
  reply.clearCookie(legacyGoogleStateCookieName, { path: "/" });
  reply.clearCookie(legacyGoogleVerifierCookieName, { path: "/" });
  reply.clearCookie(legacyGoogleReturnToCookieName, { path: "/" });
}

function matchesState(expected: string | undefined, received: string | undefined) {
  if (!expected || !received) return false;
  const expectedBuffer = Buffer.from(expected);
  const receivedBuffer = Buffer.from(received);
  return expectedBuffer.length === receivedBuffer.length && timingSafeEqual(expectedBuffer, receivedBuffer);
}

function safeReturnTo(candidate?: string) {
  if (!candidate || candidate.length > 1800 || !candidate.startsWith("/") || candidate.startsWith("//")) return "/";
  try {
    const destination = new URL(candidate, env.FRONTEND_ORIGIN);
    if (destination.origin !== new URL(env.FRONTEND_ORIGIN).origin) return "/";
    return `${destination.pathname}${destination.search}${destination.hash}`;
  } catch {
    return "/";
  }
}

function loginRedirect(error?: string, returnTo = "/") {
  const destination = new URL(safeReturnTo(returnTo), env.FRONTEND_ORIGIN);
  if (error) destination.searchParams.set("auth_error", error);
  else destination.searchParams.set("auth", "google");
  return destination.toString();
}

async function createSession(userId: ObjectId, reply: FastifyReply) {
  const database = await getMongoDatabase();
  const token = createSessionToken();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + sessionMaxAge * 1000);

  await sessionsCollection(database).insertOne({
    tokenHash: hashSessionToken(token),
    userId,
    expiresAt,
    createdAt: now,
  });

  setSessionCookie(reply, token);
}

export const authRoutes: FastifyPluginAsync = async (app) => {
  app.get("/auth/providers", async () => ({
    data: { google: isGoogleOAuthConfigured() },
  }));

  app.get<{ Querystring: { returnTo?: string } }>("/auth/google", async (request, reply) => {
    const returnTo = safeReturnTo(request.query.returnTo);
    if (!isGoogleOAuthConfigured()) return reply.redirect(loginRedirect("google_not_configured", returnTo));

    const state = randomBytes(32).toString("base64url");
    const verifier = randomBytes(48).toString("base64url");
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    reply.setCookie(googleStateCookieName, state, oauthCookieOptions());
    reply.setCookie(googleVerifierCookieName, verifier, oauthCookieOptions());
    reply.setCookie(googleReturnToCookieName, returnTo, oauthCookieOptions());

    const authorizationUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authorizationUrl.searchParams.set("client_id", env.GOOGLE_CLIENT_ID!);
    authorizationUrl.searchParams.set("redirect_uri", env.GOOGLE_REDIRECT_URI!);
    authorizationUrl.searchParams.set("response_type", "code");
    authorizationUrl.searchParams.set("scope", "openid email profile");
    authorizationUrl.searchParams.set("state", state);
    authorizationUrl.searchParams.set("code_challenge", challenge);
    authorizationUrl.searchParams.set("code_challenge_method", "S256");
    authorizationUrl.searchParams.set("prompt", "select_account");
    return reply.redirect(authorizationUrl.toString());
  });

  app.get<{ Querystring: { code?: string; state?: string; error?: string } }>("/auth/google/callback", async (request, reply) => {
    const stateCookie = request.cookies[googleStateCookieName] ?? request.cookies[legacyGoogleStateCookieName];
    const verifier = request.cookies[googleVerifierCookieName] ?? request.cookies[legacyGoogleVerifierCookieName];
    const returnTo = safeReturnTo(request.cookies[googleReturnToCookieName] ?? request.cookies[legacyGoogleReturnToCookieName]);
    clearGoogleOAuthCookies(reply);

    if (request.query.error) return reply.redirect(loginRedirect("google_cancelled", returnTo));
    if (!matchesState(stateCookie, request.query.state) || !verifier || !request.query.code) {
      return reply.redirect(loginRedirect("google_state", returnTo));
    }
    if (!isGoogleOAuthConfigured()) return reply.redirect(loginRedirect("google_not_configured", returnTo));
    if (!isMongoConfigured()) return reply.redirect(loginRedirect("auth_not_configured", returnTo));

    try {
      const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: env.GOOGLE_CLIENT_ID!,
          client_secret: env.GOOGLE_CLIENT_SECRET!,
          code: request.query.code,
          code_verifier: verifier,
          grant_type: "authorization_code",
          redirect_uri: env.GOOGLE_REDIRECT_URI!,
        }),
      });
      if (!tokenResponse.ok) throw new Error("Google token exchange failed.");
      const tokenPayload = z.object({ access_token: z.string().min(1) }).parse(await tokenResponse.json());

      const profileResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
        headers: { Authorization: `Bearer ${tokenPayload.access_token}` },
      });
      if (!profileResponse.ok) throw new Error("Google profile lookup failed.");
      const profile = googleProfileSchema.parse(await profileResponse.json());
      if (!profile.email_verified) return reply.redirect(loginRedirect("google_email_unverified", returnTo));

      const database = await getMongoDatabase();
      const users = usersCollection(database);
      let user = await users.findOne({ googleSub: profile.sub });

      if (!user) {
        user = await users.findOne({ email: profile.email });
        if (user) {
          await users.updateOne({ _id: user._id }, { $set: { googleSub: profile.sub, updatedAt: new Date() } });
        } else {
          const now = new Date();
          const providedName = profile.name?.trim() || profile.email.split("@")[0] || "KORA customer";
          user = {
            _id: new ObjectId(),
            email: profile.email,
            name: providedName.slice(0, 80),
            googleSub: profile.sub,
            createdAt: now,
            updatedAt: now,
          };
          await users.insertOne(user);
        }
      }

      await createSession(user._id, reply);
      return reply.redirect(loginRedirect(undefined, returnTo));
    } catch (error) {
      app.log.error(error, "Google sign-in failed");
      return reply.redirect(loginRedirect("google_failed", returnTo));
    }
  });

  app.post("/auth/signup", async (request, reply) => {
    if (!isMongoConfigured()) {
      return authError(reply, "AUTH_NOT_CONFIGURED", "Authentication is not configured on the server.");
    }

    const result = signupSchema.safeParse(request.body);
    if (!result.success) {
      return reply.code(400).send({
        error: {
          code: "INVALID_SIGNUP",
          message: "Enter your name, a valid email, an Indian mobile number, and a password of at least 8 characters.",
          fields: result.error.flatten().fieldErrors,
        },
      });
    }

    try {
      const database = await getMongoDatabase();
      const users = usersCollection(database);
      const existingUser = await users.findOne({ email: result.data.email });

      if (existingUser) {
        return authError(reply, "EMAIL_IN_USE", "An account with this email already exists.", 409);
      }

      const now = new Date();
      const user: UserDocument = {
        _id: new ObjectId(),
        name: result.data.name,
        email: result.data.email,
        phone: result.data.phone,
        passwordHash: await hash(result.data.password, 12),
        createdAt: now,
        updatedAt: now,
      };

      await users.insertOne(user);
      await createSession(user._id, reply);

      return reply.code(201).send({ data: { user: publicUser(user) } });
    } catch (error) {
      app.log.error(error, "Signup failed");
      return authError(reply, "AUTH_UNAVAILABLE", "We could not create your account right now.");
    }
  });

  app.post("/auth/login", async (request, reply) => {
    if (!isMongoConfigured()) {
      return authError(reply, "AUTH_NOT_CONFIGURED", "Authentication is not configured on the server.");
    }

    const result = loginSchema.safeParse(request.body);
    if (!result.success) {
      return authError(reply, "INVALID_LOGIN", "Enter a valid email and password.", 400);
    }

    try {
      const database = await getMongoDatabase();
      const user = await usersCollection(database).findOne({ email: result.data.email });
      const validPassword = user?.passwordHash ? await compare(result.data.password, user.passwordHash) : false;

      if (!user || !validPassword) {
        return authError(reply, "INVALID_CREDENTIALS", "Email or password is incorrect.", 401);
      }

      await createSession(user._id, reply);
      return reply.send({ data: { user: publicUser(user) } });
    } catch (error) {
      app.log.error(error, "Login failed");
      return authError(reply, "AUTH_UNAVAILABLE", "We could not sign you in right now.");
    }
  });

  app.get("/auth/me", async (request, reply) => {
    if (!isMongoConfigured()) {
      return reply.send({ data: { user: null }, meta: { configured: false } });
    }

    try {
      const user = await getSessionUser(request, reply);
      return reply.send({ data: { user: user ? publicUser(user) : null }, meta: { configured: true } });
    } catch (error) {
      app.log.error(error, "Session lookup failed");
      return authError(reply, "AUTH_UNAVAILABLE", "We could not check your session right now.");
    }
  });

  app.get("/auth/profile", async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    if (!isMongoConfigured()) {
      return authError(reply, "AUTH_NOT_CONFIGURED", "Authentication is not configured on the server.");
    }

    try {
      const user = await getSessionUser(request, reply);
      if (!user) return authError(reply, "NOT_SIGNED_IN", "Please sign in to view your account.", 401);
      const addresses = (user.addresses ?? []).map((address) => ({ ...address, label: address.label ?? "Other" as const }));
      return reply.send({ data: { user: publicUser(user), addresses } });
    } catch (error) {
      app.log.error(error, "Account profile lookup failed");
      return authError(reply, "PROFILE_UNAVAILABLE", "We could not load your account right now.");
    }
  });

  app.put("/auth/profile", async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    if (!isMongoConfigured()) {
      return authError(reply, "AUTH_NOT_CONFIGURED", "Authentication is not configured on the server.");
    }

    const result = profileSchema.safeParse(request.body);
    if (!result.success) {
      return reply.code(400).send({
        error: {
          code: "INVALID_PROFILE",
          message: "Check your name, mobile number, and delivery address details.",
          fields: result.error.flatten().fieldErrors,
        },
      });
    }

    try {
      const user = await getSessionUser(request, reply);
      if (!user) return authError(reply, "NOT_SIGNED_IN", "Please sign in to update your account.", 401);

      const addresses: DeliveryAddressDocument[] = result.data.addresses;
      if (addresses.length > 0) {
        const defaultAddress = addresses.findIndex((address) => address.isDefault);
        const defaultIndex = defaultAddress >= 0 ? defaultAddress : 0;
        addresses.forEach((address, index) => { address.isDefault = index === defaultIndex; });
      }

      const updatedAt = new Date();
      await usersCollection(await getMongoDatabase()).updateOne(
        { _id: user._id },
        { $set: { name: result.data.name, phone: result.data.phone, addresses, updatedAt } },
      );

      const updatedUser: UserDocument = { ...user, name: result.data.name, phone: result.data.phone, addresses, updatedAt };
      return reply.send({ data: { user: publicUser(updatedUser), addresses } });
    } catch (error) {
      app.log.error(error, "Account profile update failed");
      return authError(reply, "PROFILE_UNAVAILABLE", "We could not save your account right now.");
    }
  });

  app.post("/auth/logout", async (request, reply) => {
    const token = request.cookies[sessionCookieName] ?? request.cookies[legacySessionCookieName];

    try {
      if (token && isMongoConfigured()) {
        const database = await getMongoDatabase();
        await sessionsCollection(database).deleteOne({ tokenHash: hashSessionToken(token) });
      }
    } catch (error) {
      app.log.error(error, "Logout cleanup failed");
    } finally {
      clearSessionCookie(reply);
    }

    return reply.send({ data: { loggedOut: true } });
  });
};
