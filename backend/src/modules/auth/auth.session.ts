import type { FastifyReply, FastifyRequest } from "fastify";

import { env } from "../../config/env.js";
import { getMongoDatabase, hashSessionToken, sessionsCollection, usersCollection, type UserDocument } from "../../db/mongodb.js";

export const legacySessionCookieName = "form_session";
export const sessionCookieName = env.SESSION_COOKIE_NAME === legacySessionCookieName ? "kora_session" : env.SESSION_COOKIE_NAME;

export async function getSessionUser(request: FastifyRequest, reply: FastifyReply): Promise<UserDocument | null> {
  const token = request.cookies[sessionCookieName] ?? request.cookies[legacySessionCookieName];
  const hasLegacySessionCookie = !request.cookies[sessionCookieName] && Boolean(request.cookies[legacySessionCookieName]);
  if (!token) return null;

  const database = await getMongoDatabase();
  const session = await sessionsCollection(database).findOne({
    tokenHash: hashSessionToken(token),
    expiresAt: { $gt: new Date() },
  });

  if (!session) return null;
  const user = await usersCollection(database).findOne({ _id: session.userId });
  if (user && hasLegacySessionCookie) {
    reply.setCookie(sessionCookieName, token, {
      httpOnly: true,
      secure: env.NODE_ENV === "production" || env.COOKIE_SAME_SITE === "none",
      sameSite: env.COOKIE_SAME_SITE,
      maxAge: env.SESSION_TTL_DAYS * 24 * 60 * 60,
      path: "/",
    });
    reply.clearCookie(legacySessionCookieName, { path: "/" });
  }
  return user;
}
