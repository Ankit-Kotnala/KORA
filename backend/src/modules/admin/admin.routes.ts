import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";

import { env } from "../../config/env.js";
import { customFitQuotesCollection, getMongoDatabase, isMongoConfigured, operationsDiscountsCollection, operationsProductsCollection, usersCollection } from "../../db/mongodb.js";
import { getSessionUser } from "../auth/auth.session.js";

const productId = z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80);
const productSchema = z.object({
  productId,
  name: z.string().trim().min(1).max(120),
  category: z.enum(["Jeans", "Trousers", "Chinos", "Shorts"]),
  description: z.string().trim().max(2000),
  pricePaise: z.number().int().nonnegative().max(100_000_000),
  variants: z.array(z.object({ size: z.string().trim().min(1).max(20), stock: z.number().int().nonnegative().max(1_000_000) })).min(1).max(100),
  supplier: z.string().trim().max(200),
  qualityStatus: z.enum(["pending", "approved", "rejected"]),
  qualityNotes: z.string().trim().max(2000),
}).refine((data) => new Set(data.variants.map((variant) => variant.size.toLowerCase())).size === data.variants.length, { message: "Sizes must be unique." });

const discountSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{2,40}$/),
  percentOff: z.number().int().min(1).max(100),
  firstOrderOnly: z.boolean(),
  oncePerCustomer: z.boolean(),
  maxRedemptions: z.number().int().positive().nullable(),
  startsAt: z.string().datetime().nullable(),
  endsAt: z.string().datetime().nullable(),
  enabled: z.boolean(),
}).refine((data) => !data.startsAt || !data.endsAt || new Date(data.startsAt) < new Date(data.endsAt), { message: "The end must follow the start." });

async function requireAdmin(request: FastifyRequest, reply: FastifyReply) {
  reply.header("Cache-Control", "no-store");
  if (!isMongoConfigured()) {
    reply.code(503).send({ error: { code: "ADMIN_UNAVAILABLE", message: "Administration is unavailable." } });
    return null;
  }
  const user = await getSessionUser(request, reply);
  const administrators = new Set(env.ADMIN_USER_IDS.split(",").map((id) => id.trim().toLowerCase()).filter(Boolean));
  if (!user || !administrators.has(user._id.toHexString())) {
    reply.code(403).send({ error: { code: "ADMIN_REQUIRED", message: "Administrator access is required." } });
    return null;
  }
  if (!["GET", "HEAD", "OPTIONS"].includes(request.method) && request.headers.origin !== new URL(env.FRONTEND_ORIGIN).origin) {
    reply.code(403).send({ error: { code: "INVALID_ORIGIN", message: "This request could not be verified." } });
    return null;
  }
  return user;
}

export const adminRoutes: FastifyPluginAsync = async (app) => {
  app.get("/admin/overview", async (request, reply) => {
    const user = await requireAdmin(request, reply);
    if (!user) return;
    const db = await getMongoDatabase();
    const [products, discounts, quotes] = await Promise.all([
      operationsProductsCollection(db).find().sort({ updatedAt: -1 }).limit(500).toArray(),
      operationsDiscountsCollection(db).find().sort({ updatedAt: -1 }).limit(500).toArray(),
      customFitQuotesCollection(db).find().sort({ createdAt: -1 }).limit(100).toArray(),
    ]);
    const customers = await usersCollection(db).find({ _id: { $in: quotes.map((quote) => quote.userId) } }, { projection: { name: 1, email: 1 } }).toArray();
    const customerById = new Map(customers.map((customer) => [customer._id.toHexString(), { name: customer.name, email: customer.email }]));
    return { data: {
      products: products.map(({ _id, updatedBy, ...product }) => product),
      discounts: discounts.map(({ _id, updatedBy, ...discount }) => discount),
      quotes: quotes.map(({ _id, userId, ...quote }) => ({ ...quote, customer: customerById.get(userId.toHexString()) ?? null })),
    } };
  });

  app.put("/admin/products/:productId", async (request, reply) => {
    const user = await requireAdmin(request, reply);
    if (!user) return;
    const params = z.object({ productId }).safeParse(request.params);
    const input = productSchema.safeParse(request.body);
    if (!params.success || !input.success || params.data.productId !== input.data.productId) return reply.code(400).send({ error: { code: "INVALID_PRODUCT", message: "Check the product details and ensure each size is unique." } });
    const now = new Date();
    await operationsProductsCollection(await getMongoDatabase()).updateOne(
      { productId: input.data.productId },
      { $set: { ...input.data, updatedAt: now, updatedBy: user._id }, $setOnInsert: { createdAt: now } },
      { upsert: true },
    );
    return { data: { saved: true } };
  });

  app.put("/admin/discounts/:code", async (request, reply) => {
    const user = await requireAdmin(request, reply);
    if (!user) return;
    const params = z.object({ code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{2,40}$/) }).safeParse(request.params);
    const input = discountSchema.safeParse(request.body);
    if (!params.success || !input.success || params.data.code !== input.data.code) return reply.code(400).send({ error: { code: "INVALID_DISCOUNT", message: "Check the discount details and dates." } });
    const now = new Date();
    await operationsDiscountsCollection(await getMongoDatabase()).updateOne(
      { code: input.data.code },
      { $set: { ...input.data, startsAt: input.data.startsAt ? new Date(input.data.startsAt) : null, endsAt: input.data.endsAt ? new Date(input.data.endsAt) : null, updatedAt: now, updatedBy: user._id }, $setOnInsert: { createdAt: now } },
      { upsert: true },
    );
    return { data: { saved: true } };
  });
};
