import { randomUUID } from "node:crypto";

import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";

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

    return {
      data: {
        quoteId: randomUUID(),
        fit: result.data.fit,
        measurements: result.data.measurements,
        adjustments: result.data.adjustments ?? { seat: 0, thigh: 0, rise: 0, length: 0 },
        price: 8900,
        currency: "INR",
        leadTimeBusinessDays: { min: 10, max: 14 },
        status: "quote_only",
      },
    };
  });
};
