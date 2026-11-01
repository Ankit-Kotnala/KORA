import { randomUUID } from "node:crypto";

import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";

import { env } from "../../config/env.js";
import { customFitQuotesCollection, getMongoDatabase, isMongoConfigured } from "../../db/mongodb.js";
import { getSessionUser } from "../auth/auth.session.js";

const fitSchema = z.enum(["straight", "relaxed", "wide"]);
const measurementsSchema = z.object({
  waist: z.number().positive().max(70),
  seat: z.number().positive().max(80),
  thigh: z.number().positive().max(50),
  inseam: z.number().positive().max(60),
});

const adjustmentsSchema = z.object({
  seat: z.number().min(-3).max(3),
  thigh: z.number().min(-3).max(3),
  rise: z.number().min(-2).max(2),
  length: z.number().min(-4).max(4),
}).optional();

const quoteSchema = z.object({
  fit: fitSchema,
  measurements: measurementsSchema,
  adjustments: adjustmentsSchema,
});

export const customOrderRoutes: FastifyPluginAsync = async (app) => {
  app.post("/custom-orders/quote", async (request, reply) => {
    const result = quoteSchema.safeParse(request.body);

    if (!result.success) {
      return reply.code(400).send({
        error: {
          code: "INVALID_MEASUREMENTS",
          message: "Please provide a fit and valid measurements in inches.",
          fields: result.error.flatten().fieldErrors,
        },
      });
    }

    const { CUSTOM_FIT_PRICE_PAISE: pricePaise, CUSTOM_FIT_LEAD_MIN_DAYS: min, CUSTOM_FIT_LEAD_MAX_DAYS: max, CUSTOM_FIT_QUOTE_TTL_DAYS: ttlDays } = env;
    if (!pricePaise || !min || !max || !ttlDays || min > max || !isMongoConfigured()) {
      return reply.code(503).send({ error: { code: "QUOTES_UNAVAILABLE", message: "Custom quotes aren’t available yet. Please check back soon." } });
    }

    try {
      const user = await getSessionUser(request, reply);
      if (!user) return reply.code(401).send({ error: { code: "AUTH_REQUIRED", message: "Sign in to request a custom quote." } });
      const now = new Date();
      const quote = {
        quoteId: randomUUID(),
        userId: user._id,
        fit: result.data.fit,
        measurements: result.data.measurements,
        adjustments: result.data.adjustments ?? { seat: 0, thigh: 0, rise: 0, length: 0 },
        pricePaise,
        leadTimeBusinessDays: { min, max },
        createdAt: now,
        expiresAt: new Date(now.getTime() + ttlDays * 86_400_000),
      };
      await customFitQuotesCollection(await getMongoDatabase()).insertOne(quote);
      return { data: { quoteId: quote.quoteId, fit: quote.fit, measurements: quote.measurements, adjustments: quote.adjustments, price: pricePaise / 100, currency: "INR", leadTimeBusinessDays: quote.leadTimeBusinessDays, expiresAt: quote.expiresAt.toISOString(), status: "quote_only" } };
    } catch (error) {
      app.log.error(error, "Custom quote creation failed");
      return reply.code(503).send({ error: { code: "QUOTES_UNAVAILABLE", message: "We couldn’t create your quote. Please try again." } });
    }
  });
};
