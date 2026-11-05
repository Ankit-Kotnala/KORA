import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  HOST: z.string().default("127.0.0.1"),
  FRONTEND_ORIGIN: z.string().url().default("http://localhost:3000"),
  MONGODB_URI: z.string().min(1).optional(),
  MONGODB_DATABASE: z.string().min(1).default("KORA"),
  SESSION_COOKIE_NAME: z.string().min(1).default("kora_session"),
  SESSION_TTL_DAYS: z.coerce.number().int().positive().default(30),
  COOKIE_SAME_SITE: z.enum(["lax", "strict", "none"]).default("lax"),
  GOOGLE_CLIENT_ID: z.string().min(1).optional(),
  GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
  GOOGLE_REDIRECT_URI: z.string().url().optional(),
  CUSTOM_FIT_PRICE_PAISE: z.coerce.number().int().positive().max(100_000_000).optional(),
  CUSTOM_FIT_LEAD_MIN_DAYS: z.coerce.number().int().positive().optional(),
  CUSTOM_FIT_LEAD_MAX_DAYS: z.coerce.number().int().positive().optional(),
  CUSTOM_FIT_QUOTE_TTL_DAYS: z.coerce.number().int().positive().optional(),
  ADMIN_USER_IDS: z.string().default(""),
  CHECKOUT_FLAT_SHIPPING_PAISE: z.preprocess((value) => typeof value === "string" && !value.trim() ? undefined : value, z.coerce.number().int().nonnegative().max(100_000_000).optional()),
  CHECKOUT_TAX_RATE_BPS: z.preprocess((value) => typeof value === "string" && !value.trim() ? undefined : value, z.coerce.number().int().min(0).max(10000).optional()),
  CHECKOUT_TAX_MODE: z.enum(["inclusive", "exclusive"]).optional(),
  CHECKOUT_TAX_SHIPPING: z.enum(["true", "false"]).optional(),
  CHECKOUT_PINCODE_PREFIXES: z.string().min(1).optional(),
  RAZORPAY_KEY_ID: z.string().min(1).optional(),
  RAZORPAY_KEY_SECRET: z.string().min(1).optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().min(1).optional(),
}).superRefine((values, context) => {
  if (!values.GOOGLE_REDIRECT_URI) return;

  const redirect = new URL(values.GOOGLE_REDIRECT_URI);
  if (redirect.pathname !== "/api/v1/auth/google/callback") {
    context.addIssue({ code: "custom", path: ["GOOGLE_REDIRECT_URI"], message: "Use the backend callback path /api/v1/auth/google/callback." });
  }

  if (values.NODE_ENV === "development" && redirect.origin === new URL(values.FRONTEND_ORIGIN).origin) {
    context.addIssue({ code: "custom", path: ["GOOGLE_REDIRECT_URI"], message: "Google's callback must point to the backend server, not the frontend origin." });
  }
});

export const env = envSchema.parse(process.env);
