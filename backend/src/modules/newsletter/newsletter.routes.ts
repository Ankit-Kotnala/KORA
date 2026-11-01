import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";

import { getMongoDatabase, isMongoConfigured, newsletterSignupsCollection } from "../../db/mongodb.js";

const signupSchema = z.object({ email: z.string().trim().toLowerCase().email().max(254) });

export const newsletterRoutes: FastifyPluginAsync = async (app) => {
  app.post("/newsletter/signups", async (request, reply) => {
    const input = signupSchema.safeParse(request.body);
    if (!input.success) return reply.code(400).send({ error: { code: "INVALID_EMAIL", message: "Enter a valid email address." } });
    if (!isMongoConfigured()) return reply.code(503).send({ error: { code: "NEWSLETTER_UNAVAILABLE", message: "Signups are unavailable right now. Please try again later." } });

    try {
      const database = await getMongoDatabase();
      const now = new Date();
      await newsletterSignupsCollection(database).updateOne(
        { email: input.data.email },
        { $setOnInsert: { email: input.data.email, status: "pending", source: "website", createdAt: now, updatedAt: now } },
        { upsert: true },
      );
      // The same response is returned for existing addresses to avoid exposing the list.
      return { data: { received: true } };
    } catch (error) {
      if ((error as { code?: number }).code === 11000) return { data: { received: true } };
      app.log.error(error, "Newsletter signup failed");
      return reply.code(503).send({ error: { code: "NEWSLETTER_UNAVAILABLE", message: "We couldn’t save your signup. Please try again later." } });
    }
  });
};
