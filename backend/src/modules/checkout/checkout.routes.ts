import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";

import { env } from "../../config/env.js";
import { customFitQuotesCollection, customerCartCollection, getMongoDatabase, isMongoConfigured, operationsProductsCollection } from "../../db/mongodb.js";
import { getSessionUser } from "../auth/auth.session.js";

const estimateSchema = z.object({ pincode: z.string().regex(/^\d{6}$/) });

export const checkoutRoutes: FastifyPluginAsync = async (app) => {
  app.post("/checkout/estimate", async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    const input = estimateSchema.safeParse(request.body);
    if (!input.success) return reply.code(400).send({ error: { code: "INVALID_PINCODE", message: "Enter a valid six-digit Indian PIN code." } });

    const { CHECKOUT_FLAT_SHIPPING_PAISE: shipping, CHECKOUT_TAX_RATE_BPS: rate, CHECKOUT_TAX_MODE: mode, CHECKOUT_TAX_SHIPPING: taxShipping, CHECKOUT_PINCODE_PREFIXES: coverage } = env;
    if (!isMongoConfigured() || shipping === undefined || rate === undefined || !mode || !taxShipping || !coverage) {
      return reply.code(503).send({ error: { code: "CHECKOUT_NOT_READY", message: "Checkout estimates aren’t available yet. Please check back soon." } });
    }
    const prefixes = coverage.split(",").map((prefix) => prefix.trim()).filter(Boolean);
    if (!prefixes.length || prefixes.some((prefix) => prefix !== "*" && !/^\d{1,6}$/.test(prefix))) {
      request.log.error("Invalid configured delivery coverage");
      return reply.code(503).send({ error: { code: "CHECKOUT_NOT_READY", message: "Checkout estimates aren’t available yet. Please check back soon." } });
    }
    if (!prefixes.some((prefix) => prefix === "*" || input.data.pincode.startsWith(prefix))) {
      return reply.code(400).send({ error: { code: "DELIVERY_UNAVAILABLE", message: "Delivery isn’t available for this PIN code yet." } });
    }

    try {
      const user = await getSessionUser(request, reply);
      if (!user) return reply.code(401).send({ error: { code: "AUTH_REQUIRED", message: "Sign in to review your bag." } });
      const db = await getMongoDatabase();
      const cart = await customerCartCollection(db).find({ userId: user._id }).toArray();
      if (!cart.length) return reply.code(400).send({ error: { code: "EMPTY_BAG", message: "Your bag is empty." } });
      const ids = cart.filter((line) => !line.productId.startsWith("custom-")).map((line) => line.productId);
      const products = await operationsProductsCollection(db).find({ productId: { $in: ids } }).toArray();
      const items = [];
      for (const line of cart) {
        if (!Number.isSafeInteger(line.quantity) || line.quantity < 1 || line.quantity > 100) return reply.code(400).send({ error: { code: "INVALID_QUANTITY", message: "Please update the quantity in your bag." } });
        if (line.productId.startsWith("custom-")) {
          const quote = await customFitQuotesCollection(db).findOne({ quoteId: line.productId.slice(7), userId: user._id, expiresAt: { $gt: new Date() } });
          if (!quote || String(quote.measurements.waist) !== line.size) return reply.code(400).send({ error: { code: "QUOTE_EXPIRED", message: "A custom quote in your bag has expired. Please request a new quote." } });
          items.push({ productId: line.productId, name: `${quote.fit[0].toUpperCase()}${quote.fit.slice(1)} made to measure`, size: line.size, quantity: line.quantity, unitPricePaise: quote.pricePaise });
        } else {
          const product = products.find((item) => item.productId === line.productId);
          const variant = product?.variants.find((item) => item.size === line.size);
          if (!product || product.qualityStatus !== "approved" || !product.supplier || product.pricePaise <= 0 || !variant || variant.stock < line.quantity) {
            return reply.code(409).send({ error: { code: "ITEM_UNAVAILABLE", message: "A pair in your bag is unavailable in the selected size. Please update your bag." } });
          }
          items.push({ productId: product.productId, name: product.name, size: line.size, quantity: line.quantity, unitPricePaise: product.pricePaise });
        }
      }
      if (items.some((item) => !Number.isSafeInteger(item.unitPricePaise) || item.unitPricePaise <= 0)) return reply.code(400).send({ error: { code: "INVALID_PRICE", message: "A pair in your bag needs a new price. Please update your bag." } });
      const subtotal = items.reduce((sum, item) => sum + BigInt(item.unitPricePaise) * BigInt(item.quantity), 0n);
      const taxable = subtotal + (taxShipping === "true" ? BigInt(shipping) : 0n);
      const divisor = mode === "inclusive" ? BigInt(10000 + rate) : 10000n;
      const tax = (taxable * BigInt(rate) + divisor / 2n) / divisor;
      const total = subtotal + BigInt(shipping) + (mode === "exclusive" ? tax : 0n);
      if ([subtotal, tax, total].some((value) => value > BigInt(Number.MAX_SAFE_INTEGER))) return reply.code(400).send({ error: { code: "INVALID_TOTAL", message: "Please update your bag before continuing." } });
      const subtotalPaise = Number(subtotal);
      const taxPaise = Number(tax);
      const totalPaise = Number(total);
      return { data: { items, subtotalPaise, shippingPaise: shipping, taxPaise, taxIncluded: mode === "inclusive", totalPaise, currency: "INR" } };
    } catch (error) {
      app.log.error(error, "Checkout estimate failed");
      return reply.code(503).send({ error: { code: "CHECKOUT_UNAVAILABLE", message: "We couldn’t prepare your estimate. Please try again." } });
    }
  });
};
