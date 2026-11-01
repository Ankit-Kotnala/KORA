import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";

import { getMongoDatabase, isMongoConfigured, customerCartCollection, customerSavedItemsCollection, customFitQuotesCollection } from "../../db/mongodb.js";
import { getSessionUser } from "../auth/auth.session.js";

const productIds = new Set([
  "classic-straight-indigo",
  "relaxed-fit-jeans",
  "wide-leg-denim",
  "tapered-fit-denim",
  "slim-fit-jeans",
  "black-denim",
  "everyday-cargo-trouser",
  "cotton-chino",
  "easy-wide-leg-trouser",
  "weekend-short",
  "denim-short",
]);

const fitSchema = z.enum(["straight", "relaxed", "wide"]);
const customLineSchema = z.object({ fit: fitSchema, price: z.number().positive() });
const productIdSchema = z.string().min(1).max(128);
const sizeSchema = z.string().regex(/^\d{1,3}(?:\.\d{1,2})?$/, "Choose a valid size.");
const maxCartQuantity = 100;

function validateCartProduct(line: { productId: string; custom?: { fit: "straight" | "relaxed" | "wide"; price: number } }, context: z.RefinementCtx) {
  const isCustom = line.productId.startsWith("custom-");
  if (isCustom && (!/^custom-[0-9a-f-]{36}$/i.test(line.productId) || !line.custom)) {
    context.addIssue({ code: "custom", message: "The made-to-measure pair is invalid." });
  } else if (!isCustom && (!productIds.has(line.productId) || line.custom)) {
    context.addIssue({ code: "custom", message: "That product is unavailable." });
  }
}

const cartLineSchema = z.object({ productId: productIdSchema, size: sizeSchema, custom: customLineSchema.optional() })
  .superRefine(validateCartProduct);
const cartAdjustmentSchema = z.object({
  productId: productIdSchema,
  size: sizeSchema,
  custom: customLineSchema.optional(),
  delta: z.union([z.literal(-1), z.literal(1)]),
}).superRefine(validateCartProduct);

function apiError(reply: FastifyReply, code: string, message: string, statusCode: number) {
  return reply.code(statusCode).send({ error: { code, message } });
}

async function requireAccount(request: FastifyRequest, reply: FastifyReply) {
  if (!isMongoConfigured()) {
    apiError(reply, "STORE_NOT_CONFIGURED", "Account storage is not configured on the server.", 503);
    return null;
  }
  const user = await getSessionUser(request, reply);
  if (!user) {
    apiError(reply, "AUTH_REQUIRED", "Sign in to use your bag and saved items.", 401);
    return null;
  }
  return user;
}

function lineResult(line: { productId: string; size: string; quantity: number; custom?: { fit: "straight" | "relaxed" | "wide"; price: number } }) {
  return { productId: line.productId, size: line.size, quantity: line.quantity, ...(line.custom ? { custom: line.custom } : {}) };
}

export const storeRoutes: FastifyPluginAsync = async (app) => {
  app.get("/store", async (request, reply) => {
    try {
      const user = await requireAccount(request, reply);
      if (!user) return;
      const database = await getMongoDatabase();
      const [cart, savedItems] = await Promise.all([
        customerCartCollection(database).find({ userId: user._id }).sort({ createdAt: 1 }).toArray(),
        customerSavedItemsCollection(database).find({ userId: user._id }).sort({ createdAt: 1 }).toArray(),
      ]);
      return { data: { cart: cart.map(lineResult), favorites: savedItems.map((item) => item.productId) } };
    } catch (error) {
      app.log.error(error, "Account store load failed");
      return apiError(reply, "STORE_UNAVAILABLE", "We could not load your bag and saved items.", 503);
    }
  });

  app.post<{ Body: z.infer<typeof cartLineSchema> }>("/store/cart", async (request, reply) => {
    const parsed = cartLineSchema.safeParse(request.body);
    if (!parsed.success) return apiError(reply, "INVALID_CART_LINE", "Choose a valid product and size.", 400);

    try {
      const user = await requireAccount(request, reply);
      if (!user) return;
      const database = await getMongoDatabase();
      const collection = customerCartCollection(database);
      const { productId, size, custom } = parsed.data;
      const now = new Date();
      const key = { userId: user._id, productId, size };
      let storedCustom: { fit: "straight" | "relaxed" | "wide"; price: number } | undefined;
      if (custom) {
        const quote = await customFitQuotesCollection(database).findOne({ quoteId: productId.slice(7), userId: user._id, expiresAt: { $gt: now } });
        if (!quote || String(quote.measurements.waist) !== size) return apiError(reply, "QUOTE_EXPIRED", "Your custom quote is unavailable or has expired. Please request a new quote.", 400);
        storedCustom = { fit: quote.fit, price: quote.pricePaise / 100 };
      }
      const update = {
        $inc: { quantity: 1 },
        $set: { updatedAt: now },
        $setOnInsert: { userId: user._id, productId, size, createdAt: now, ...(storedCustom ? { custom: storedCustom } : {}) },
      };

      let updateResult;
      try {
        updateResult = await collection.updateOne({ ...key, quantity: { $lt: maxCartQuantity } }, update, { upsert: true });
      } catch (error) {
        if ((error as { code?: number }).code !== 11000) throw error;
        updateResult = await collection.updateOne({ ...key, quantity: { $lt: maxCartQuantity } }, { $inc: { quantity: 1 }, $set: { updatedAt: now } });
      }
      if (!updateResult.matchedCount && !updateResult.upsertedCount) return apiError(reply, "CART_QUANTITY_LIMIT", `You can add up to ${maxCartQuantity} of the same item and size.`, 409);

      const line = await collection.findOne(key);
      if (!line) return apiError(reply, "STORE_UNAVAILABLE", "We could not update your bag.", 503);
      return { data: { line: lineResult(line) } };
    } catch (error) {
      app.log.error(error, "Bag update failed");
      return apiError(reply, "STORE_UNAVAILABLE", "We could not update your bag.", 503);
    }
  });

  app.post<{ Body: z.infer<typeof cartAdjustmentSchema> }>("/store/cart/adjust", async (request, reply) => {
    const parsed = cartAdjustmentSchema.safeParse(request.body);
    if (!parsed.success) return apiError(reply, "INVALID_CART_ADJUSTMENT", "That bag change is invalid.", 400);

    try {
      const user = await requireAccount(request, reply);
      if (!user) return;
      const database = await getMongoDatabase();
      const collection = customerCartCollection(database);
      const { productId, size, delta } = parsed.data;
      const key = { userId: user._id, productId, size };
      const now = new Date();

      if (delta === 1) {
        const result = await collection.updateOne({ ...key, quantity: { $lt: maxCartQuantity } }, { $inc: { quantity: 1 }, $set: { updatedAt: now } });
        if (result.matchedCount === 0) {
          const existingLine = await collection.findOne(key, { projection: { _id: 1 } });
          if (existingLine) return apiError(reply, "CART_QUANTITY_LIMIT", `You can add up to ${maxCartQuantity} of the same item and size.`, 409);
          return apiError(reply, "CART_LINE_NOT_FOUND", "That item is no longer in your bag.", 404);
        }
      } else {
        const result = await collection.updateOne({ ...key, quantity: { $gt: 1 } }, { $inc: { quantity: -1 }, $set: { updatedAt: now } });
        if (result.matchedCount === 0) {
          const removed = await collection.deleteOne({ ...key, quantity: { $lte: 1 } });
          if (removed.deletedCount === 0) return apiError(reply, "CART_LINE_NOT_FOUND", "That item is no longer in your bag.", 404);
        }
      }

      const line = await collection.findOne(key);
      return { data: { line: line ? lineResult(line) : null } };
    } catch (error) {
      app.log.error(error, "Bag quantity update failed");
      return apiError(reply, "STORE_UNAVAILABLE", "We could not update your bag.", 503);
    }
  });

  app.put<{ Params: { productId: string } }>("/store/saved/:productId", async (request, reply) => {
    if (!productIds.has(request.params.productId)) return apiError(reply, "PRODUCT_NOT_FOUND", "That product is unavailable.", 404);
    try {
      const user = await requireAccount(request, reply);
      if (!user) return;
      const database = await getMongoDatabase();
      await customerSavedItemsCollection(database).updateOne(
        { userId: user._id, productId: request.params.productId },
        { $setOnInsert: { userId: user._id, productId: request.params.productId, createdAt: new Date() } },
        { upsert: true },
      );
      return { data: { productId: request.params.productId, saved: true } };
    } catch (error) {
      app.log.error(error, "Saved item update failed");
      return apiError(reply, "STORE_UNAVAILABLE", "We could not update your saved items.", 503);
    }
  });

  app.delete<{ Params: { productId: string } }>("/store/saved/:productId", async (request, reply) => {
    if (!productIds.has(request.params.productId)) return apiError(reply, "PRODUCT_NOT_FOUND", "That product is unavailable.", 404);
    try {
      const user = await requireAccount(request, reply);
      if (!user) return;
      const database = await getMongoDatabase();
      await customerSavedItemsCollection(database).deleteOne({ userId: user._id, productId: request.params.productId });
      return { data: { productId: request.params.productId, saved: false } };
    } catch (error) {
      app.log.error(error, "Saved item removal failed");
      return apiError(reply, "STORE_UNAVAILABLE", "We could not update your saved items.", 503);
    }
  });
};
