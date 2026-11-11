import type { FastifyPluginAsync } from "fastify";
import { ObjectId } from "mongodb";
import { z } from "zod";

import { env } from "../../config/env.js";
import {
  customFitQuotesCollection,
  customerCartCollection,
  customerOrdersCollection,
  getMongoClient,
  getMongoDatabase,
  isMongoConfigured,
  operationsProductsCollection,
  operationsDiscountsCollection,
  usersCollection,
  type CustomerOrderDocument,
  type DeliveryAddressDocument,
} from "../../db/mongodb.js";
import { getSessionUser } from "../auth/auth.session.js";
import { createRazorpayTestOrder, fetchRazorpayTestPayment, getRazorpayTestKeyId, hasRazorpayTestCredentials, verifyRazorpayCheckoutSignature } from "../payments/razorpay.js";

const couponCodeSchema = z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{2,40}$/);
const estimateSchema = z.object({ pincode: z.string().regex(/^\d{6}$/), couponCode: couponCodeSchema.optional() });
const addressSchema = z.object({
  label: z.enum(["Home", "Work", "Other"]).default("Other"),
  recipient: z.string().trim().min(2).max(80),
  phone: z.string().trim().max(20).regex(/^(?:\+?91[\s-]?)?[6-9]\d{9}$/, "Enter a valid Indian mobile number."),
  line1: z.string().trim().min(3).max(120),
  line2: z.string().trim().max(120).default(""),
  city: z.string().trim().min(2).max(60),
  state: z.string().trim().min(2).max(60),
  pincode: z.string().trim().regex(/^\d{6}$/),
  landmark: z.string().trim().max(80).default(""),
});
const createOrderSchema = z.object({ address: addressSchema, couponCode: couponCodeSchema.optional() });
const verifyPaymentSchema = z.object({
  orderId: z.string().regex(/^[a-f\d]{24}$/i),
  razorpayPaymentId: z.string().regex(/^pay_[A-Za-z0-9]+$/),
  razorpaySignature: z.string().regex(/^[a-f\d]{64}$/i),
});
const failPaymentSchema = z.object({ orderId: z.string().regex(/^[a-f\d]{24}$/i) });

type PricedItem = CustomerOrderDocument["items"][number];
type CheckoutAmounts = {
  items: PricedItem[];
  subtotalPaise: number;
  shippingPaise: number;
  taxPaise: number;
  taxIncluded: boolean;
  totalPaise: number;
  currency: "INR";
  previewOnly: boolean;
  couponCode?: string;
  couponPercentOff?: number;
  discountPaise: number;
  paymentMode: "razorpay_test" | "unavailable";
};

// Local catalog pricing keeps sandbox checkout usable before operations stock is set up.
// Production always requires an approved operations product with live variant stock.
const previewCatalog: Record<string, { name: string; pricePaise: number; sizes: string[] }> = {
  "classic-straight-indigo": { name: "Classic Straight Jeans", pricePaise: 249900, sizes: ["28", "30", "32", "34", "36", "38"] },
  "relaxed-fit-jeans": { name: "Relaxed Fit Jeans", pricePaise: 279900, sizes: ["28", "30", "32", "34", "36", "38"] },
  "wide-leg-denim": { name: "Wide Leg Jeans", pricePaise: 299900, sizes: ["28", "30", "32", "34", "36", "38"] },
  "tapered-fit-denim": { name: "Tapered Fit Jeans", pricePaise: 269900, sizes: ["28", "30", "32", "34", "36", "38"] },
  "slim-fit-jeans": { name: "Slim Fit Jeans", pricePaise: 249900, sizes: ["28", "30", "32", "34", "36", "38"] },
  "black-denim": { name: "Black Denim", pricePaise: 289900, sizes: ["28", "30", "32", "34", "36", "38"] },
  "everyday-cargo-trouser": { name: "Everyday Cargo Trouser", pricePaise: 289900, sizes: ["28", "30", "32", "34", "36"] },
  "cotton-chino": { name: "Everyday Chino", pricePaise: 269900, sizes: ["28", "30", "32", "34", "36"] },
  "easy-wide-leg-trouser": { name: "Easy Wide-Leg Trouser", pricePaise: 279900, sizes: ["28", "30", "32", "34", "36"] },
  "weekend-short": { name: "Weekend Short", pricePaise: 199900, sizes: ["28", "30", "32", "34", "36"] },
  "denim-short": { name: "Denim Short", pricePaise: 219900, sizes: ["28", "30", "32", "34", "36"] },
};

function checkoutConfig() {
  const { CHECKOUT_FLAT_SHIPPING_PAISE: shipping, CHECKOUT_TAX_RATE_BPS: rate, CHECKOUT_TAX_MODE: mode, CHECKOUT_TAX_SHIPPING: taxShipping, CHECKOUT_PINCODE_PREFIXES: coverage } = env;
  if (shipping !== undefined && rate !== undefined && mode && taxShipping && coverage) return { shipping, rate, mode, taxShipping, coverage, previewOnly: false };
  if (env.NODE_ENV !== "production") return { shipping: 0, rate: 0, mode: "inclusive" as const, taxShipping: "false" as const, coverage: "*", previewOnly: true };
  return null;
}

async function persistCheckoutAddress(userId: ObjectId, input: Omit<DeliveryAddressDocument, "id" | "isDefault">): Promise<DeliveryAddressDocument | null> {
  const users = usersCollection(await getMongoDatabase());
  const profile = await users.findOne({ _id: userId }, { projection: { addresses: 1 } });
  if (!profile) return null;
  const addresses = profile.addresses ?? [];
  const normalize = (value: string) => value.trim().toLocaleLowerCase("en-IN");
  const existingIndex = addresses.findIndex((saved) =>
    saved.pincode === input.pincode &&
    normalize(saved.line1) === normalize(input.line1) &&
    normalize(saved.line2) === normalize(input.line2) &&
    normalize(saved.city) === normalize(input.city) &&
    normalize(saved.state) === normalize(input.state),
  );
  if (existingIndex >= 0) {
    const updated = { ...addresses[existingIndex], ...input, id: addresses[existingIndex].id, isDefault: addresses[existingIndex].isDefault };
    addresses[existingIndex] = updated;
    await users.updateOne({ _id: userId }, { $set: { addresses, updatedAt: new Date() } });
    return updated;
  }
  if (addresses.length >= 10) return null;
  const saved: DeliveryAddressDocument = { ...input, id: `checkout-${new ObjectId().toHexString()}`, isDefault: addresses.length === 0 };
  await users.updateOne({ _id: userId }, { $set: { addresses: [...addresses, saved], updatedAt: new Date() } });
  return saved;
}

const settledPaymentStatuses = ["captured", "test_captured", "demo_completed"] as const;
type CouponResolution = { code: string; percentOff: number; previewOnly: boolean } | { error: string };

async function resolveCoupon(db: Awaited<ReturnType<typeof getMongoDatabase>>, userId: ObjectId, code: string): Promise<CouponResolution> {
  const discount = await operationsDiscountsCollection(db).findOne({ code });
  if (!discount && code === "KORA20" && env.NODE_ENV !== "production") {
    if (await customerOrdersCollection(db).findOne({ userId, couponCode: code, paymentStatus: { $in: [...settledPaymentStatuses] } }, { projection: { _id: 1 } })) return { error: "You’ve already used that coupon." };
    return { code, percentOff: 20, previewOnly: true };
  }
  if (!discount || !discount.enabled) return { error: "That coupon code isn’t available." };
  const now = new Date();
  if (discount.startsAt && now < discount.startsAt) return { error: "That coupon isn’t active yet." };
  if (discount.endsAt && now > discount.endsAt) return { error: "That coupon has expired." };
  const orders = customerOrdersCollection(db);
  const settledFilter = { paymentStatus: { $in: [...settledPaymentStatuses] } };
  if (discount.firstOrderOnly && await orders.countDocuments({ userId, ...settledFilter })) return { error: "That coupon is for your first completed order." };
  if (discount.oncePerCustomer && await orders.findOne({ userId, couponCode: code, ...settledFilter }, { projection: { _id: 1 } })) return { error: "You’ve already used that coupon." };
  if (discount.maxRedemptions !== null && await orders.countDocuments({ couponCode: code, ...settledFilter }) >= discount.maxRedemptions) return { error: "That coupon has reached its redemption limit." };
  return { code, percentOff: discount.percentOff, previewOnly: false };
}

async function priceBag(userId: ObjectId, pincode: string, couponCode?: string): Promise<CheckoutAmounts | { error: string; code: string; status: number }> {
  const config = checkoutConfig();
  if (!isMongoConfigured() || !config) return { error: "Checkout isn’t configured yet. Please check back soon.", code: "CHECKOUT_NOT_READY", status: 503 };
  const prefixes = config.coverage.split(",").map((prefix) => prefix.trim()).filter(Boolean);
  if (!prefixes.length || prefixes.some((prefix) => prefix !== "*" && !/^\d{1,6}$/.test(prefix))) return { error: "Checkout isn’t configured yet. Please check back soon.", code: "CHECKOUT_NOT_READY", status: 503 };
  if (!prefixes.some((prefix) => prefix === "*" || pincode.startsWith(prefix))) return { error: "Delivery isn’t available for this PIN code yet.", code: "DELIVERY_UNAVAILABLE", status: 400 };

  const db = await getMongoDatabase();
  const cart = await customerCartCollection(db).find({ userId }).toArray();
  if (!cart.length) return { error: "Your bag is empty.", code: "EMPTY_BAG", status: 400 };
  const ids = cart.filter((line) => !line.productId.startsWith("custom-")).map((line) => line.productId);
  const products = await operationsProductsCollection(db).find({ productId: { $in: ids } }).toArray();
  const items: PricedItem[] = [];
  let usedCatalogPreview = false;
  for (const line of cart) {
    if (!Number.isSafeInteger(line.quantity) || line.quantity < 1 || line.quantity > 100) return { error: "Please update the quantity in your bag.", code: "INVALID_QUANTITY", status: 400 };
    if (line.productId.startsWith("custom-")) {
      const quote = await customFitQuotesCollection(db).findOne({ quoteId: line.productId.slice(7), userId, expiresAt: { $gt: new Date() } });
      if (!quote || String(quote.measurements.waist) !== line.size) return { error: "A custom quote in your bag has expired. Please request a new quote.", code: "QUOTE_EXPIRED", status: 400 };
      items.push({ productId: line.productId, name: `${quote.fit[0].toUpperCase()}${quote.fit.slice(1)} made to measure`, size: line.size, quantity: line.quantity, unitPricePaise: quote.pricePaise });
    } else {
      const product = products.find((item) => item.productId === line.productId);
      const variant = product?.variants.find((item) => item.size === line.size);
      if (product?.qualityStatus === "approved" && product.supplier && product.pricePaise > 0 && variant && variant.stock >= line.quantity) {
        items.push({ productId: product.productId, name: product.name, size: line.size, quantity: line.quantity, unitPricePaise: product.pricePaise });
      } else {
        const previewProduct = env.NODE_ENV !== "production" ? previewCatalog[line.productId] : undefined;
        if (!previewProduct || !previewProduct.sizes.includes(line.size)) return { error: "A pair in your bag is unavailable in the selected size. Please update your bag.", code: "ITEM_UNAVAILABLE", status: 409 };
        usedCatalogPreview = true;
        items.push({ productId: line.productId, name: previewProduct.name, size: line.size, quantity: line.quantity, unitPricePaise: previewProduct.pricePaise });
      }
    }
  }
  if (items.some((item) => !Number.isSafeInteger(item.unitPricePaise) || item.unitPricePaise <= 0)) return { error: "A pair in your bag needs a new price. Please update your bag.", code: "INVALID_PRICE", status: 400 };
  const subtotal = items.reduce((sum, item) => sum + BigInt(item.unitPricePaise) * BigInt(item.quantity), 0n);
  let coupon: Extract<CouponResolution, { code: string }> | undefined;
  if (couponCode) {
    const resolution = await resolveCoupon(db, userId, couponCode);
    if ("error" in resolution) return { error: resolution.error, code: "COUPON_INVALID", status: 400 };
    coupon = resolution;
  }
  const discount = coupon ? (subtotal * BigInt(coupon.percentOff) + 50n) / 100n : 0n;
  const discountedSubtotal = subtotal - discount;
  const taxable = discountedSubtotal + (config.taxShipping === "true" ? BigInt(config.shipping) : 0n);
  const divisor = config.mode === "inclusive" ? BigInt(10000 + config.rate) : 10000n;
  const tax = (taxable * BigInt(config.rate) + divisor / 2n) / divisor;
  const total = discountedSubtotal + BigInt(config.shipping) + (config.mode === "exclusive" ? tax : 0n);
  if ([subtotal, discount, tax, total].some((value) => value > BigInt(Number.MAX_SAFE_INTEGER))) return { error: "Please update your bag before continuing.", code: "INVALID_TOTAL", status: 400 };
  // Never create a pretend order when payment credentials are missing. Estimates
  // remain available for preview, while order creation is disabled everywhere.
  const paymentMode = hasRazorpayTestCredentials() ? "razorpay_test" : "unavailable";
  return {
    items,
    subtotalPaise: Number(subtotal),
    shippingPaise: config.shipping,
    taxPaise: Number(tax),
    taxIncluded: config.mode === "inclusive",
    totalPaise: Number(total),
    currency: "INR",
    previewOnly: config.previewOnly || usedCatalogPreview || Boolean(coupon?.previewOnly) || paymentMode !== "razorpay_test",
    ...(coupon ? { couponCode: coupon.code, couponPercentOff: coupon.percentOff } : {}),
    discountPaise: Number(discount),
    paymentMode,
  };
}

function isCheckoutError(value: CheckoutAmounts | { error: string; code: string; status: number }): value is { error: string; code: string; status: number } {
  return "error" in value;
}

function publicOrder(order: CustomerOrderDocument) {
  return {
    id: order._id?.toHexString(),
    orderNumber: order.orderNumber,
    status: order.status,
    paymentStatus: order.paymentStatus,
    paymentMode: order.paymentProvider === "demo" ? "demo" as const : "test" as const,
    items: order.items,
    address: order.address,
    subtotalPaise: order.subtotalPaise,
    shippingPaise: order.shippingPaise,
    taxPaise: order.taxPaise,
    taxIncluded: order.taxIncluded,
    totalPaise: order.totalPaise,
    couponCode: order.couponCode,
    discountPaise: order.discountPaise ?? 0,
    couponPercentOff: order.couponPercentOff,
    currency: order.currency,
    createdAt: order.createdAt.toISOString(),
  };
}

export const checkoutRoutes: FastifyPluginAsync = async (app) => {
  app.post("/checkout/estimate", async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    const input = estimateSchema.safeParse(request.body);
    if (!input.success) return reply.code(400).send({ error: { code: "INVALID_PINCODE", message: "Enter a valid six-digit Indian PIN code." } });
    try {
      const user = await getSessionUser(request, reply);
      if (!user) return reply.code(401).send({ error: { code: "AUTH_REQUIRED", message: "Sign in to review your bag." } });
      const amounts = await priceBag(user._id, input.data.pincode, input.data.couponCode);
      if (isCheckoutError(amounts)) return reply.code(amounts.status).send({ error: { code: amounts.code, message: amounts.error } });
      return { data: amounts };
    } catch (error) {
      app.log.error(error, "Checkout estimate failed");
      return reply.code(503).send({ error: { code: "CHECKOUT_UNAVAILABLE", message: "We couldn’t prepare your estimate. Please try again." } });
    }
  });

  app.post("/checkout/address", async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    const input = addressSchema.safeParse(request.body);
    if (!input.success) return reply.code(400).send({ error: { code: "INVALID_DELIVERY_ADDRESS", message: input.error.issues[0]?.message ?? "Enter a complete delivery address." } });
    try {
      const user = await getSessionUser(request, reply);
      if (!user) return reply.code(401).send({ error: { code: "AUTH_REQUIRED", message: "Sign in to save a delivery address." } });
      const address = await persistCheckoutAddress(user._id, input.data);
      if (!address) return reply.code(409).send({ error: { code: "ADDRESS_LIMIT", message: "Your account already has 10 saved addresses. Remove one to save another." } });
      return { data: { saved: true, address } };
    } catch (error) {
      app.log.error(error, "Checkout address save failed");
      return reply.code(503).send({ error: { code: "ADDRESS_SAVE_UNAVAILABLE", message: "We couldn’t save this address to your account right now." } });
    }
  });

  app.post("/checkout/orders", async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    const input = createOrderSchema.safeParse(request.body);
    if (!input.success) return reply.code(400).send({ error: { code: "INVALID_DELIVERY_ADDRESS", message: input.error.issues[0]?.message ?? "Enter a complete delivery address." } });
    try {
      const user = await getSessionUser(request, reply);
      if (!user) return reply.code(401).send({ error: { code: "AUTH_REQUIRED", message: "Sign in to place your order." } });
      const amounts = await priceBag(user._id, input.data.address.pincode, input.data.couponCode);
      if (isCheckoutError(amounts)) return reply.code(amounts.status).send({ error: { code: amounts.code, message: amounts.error } });
      if (!amounts.totalPaise) return reply.code(400).send({ error: { code: "INVALID_TOTAL", message: "Your order total must be greater than zero." } });
      if (amounts.paymentMode === "unavailable") return reply.code(503).send({ error: { code: "PAYMENT_NOT_READY", message: "Payments are not configured. Razorpay test credentials are required for checkout." } });

      const database = await getMongoDatabase();
      const localId = new ObjectId();
      const orderNumber = `KOR-${localId.toHexString().slice(-10).toUpperCase()}`;
      const now = new Date();
      let address: DeliveryAddressDocument = { ...input.data.address, id: `checkout-${localId.toHexString()}`, isDefault: false };
      let addressBookSynced = false;
      try {
        const savedAddress = await persistCheckoutAddress(user._id, input.data.address);
        if (savedAddress) {
          address = savedAddress;
          addressBookSynced = true;
        }
      } catch (addressError) {
        app.log.warn(addressError, "Could not add checkout address to the saved address book");
      }
      const providerOrder = await createRazorpayTestOrder(amounts.totalPaise, orderNumber);
      const order: CustomerOrderDocument = {
        _id: localId,
        orderNumber,
        userId: user._id,
        status: "pending_payment",
        paymentStatus: "pending",
        paymentProvider: "razorpay",
        razorpayOrderId: providerOrder.id,
        items: amounts.items,
        address,
        addressBookSynced,
        subtotalPaise: amounts.subtotalPaise,
        shippingPaise: amounts.shippingPaise,
        taxPaise: amounts.taxPaise,
        taxIncluded: amounts.taxIncluded,
        totalPaise: amounts.totalPaise,
        ...(amounts.couponCode ? { couponCode: amounts.couponCode, couponPercentOff: amounts.couponPercentOff } : {}),
        discountPaise: amounts.discountPaise,
        currency: "INR",
        createdAt: now,
        updatedAt: now,
      };
      await customerOrdersCollection(database).insertOne(order);
      return reply.code(201).send({ data: { mode: "razorpay_test", orderId: localId.toHexString(), orderNumber, razorpayOrderId: providerOrder.id, amountPaise: amounts.totalPaise, currency: "INR", keyId: getRazorpayTestKeyId(), customer: { name: input.data.address.recipient, email: user.email, contact: input.data.address.phone } } });
    } catch (error) {
      app.log.error(error, "Payment order creation failed");
      return reply.code(503).send({ error: { code: "PAYMENT_NOT_READY", message: "Payments aren’t ready yet. Please check the payment setup and try again." } });
    }
  });

  app.post("/checkout/verify", async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    const input = verifyPaymentSchema.safeParse(request.body);
    if (!input.success) return reply.code(400).send({ error: { code: "INVALID_PAYMENT", message: "Payment details could not be verified." } });
    try {
      const user = await getSessionUser(request, reply);
      if (!user) return reply.code(401).send({ error: { code: "AUTH_REQUIRED", message: "Sign in again to verify your order." } });
      const database = await getMongoDatabase();
      const orders = customerOrdersCollection(database);
      const localOrderId = new ObjectId(input.data.orderId);
      const order = await orders.findOne({ _id: localOrderId, userId: user._id });
      if (!order) return reply.code(404).send({ error: { code: "ORDER_NOT_FOUND", message: "We couldn’t find this order." } });
      if (order.paymentStatus === "test_captured" || order.paymentStatus === "captured") return { data: { order: publicOrder(order) } };
      const providerOrderId = order.razorpayOrderId;
      if (order.status !== "pending_payment" || !providerOrderId || !verifyRazorpayCheckoutSignature(providerOrderId, input.data.razorpayPaymentId, input.data.razorpaySignature)) return reply.code(400).send({ error: { code: "PAYMENT_SIGNATURE_INVALID", message: "The payment could not be verified." } });
      const payment = await fetchRazorpayTestPayment(input.data.razorpayPaymentId);
      if (payment.order_id !== providerOrderId || payment.amount !== order.totalPaise || payment.currency !== order.currency || payment.status !== "captured") {
        return reply.code(409).send({ error: { code: "PAYMENT_PENDING", message: "Your payment is still being confirmed. Please refresh your orders in a moment." } });
      }

      const session = getMongoClient().startSession();
      try {
        await session.withTransaction(async () => {
          const current = await orders.findOne({ _id: localOrderId, userId: user._id }, { session });
          if (!current) throw new Error("Order disappeared during payment confirmation.");
          if (current.status === "cancelled") throw new Error("This order was cancelled before payment confirmation.");
          if (current.paymentStatus === "test_captured" || current.paymentStatus === "captured") return;
          // This adapter only accepts Razorpay test keys. Never decrement live inventory for a simulated payment.
          await orders.updateOne({ _id: localOrderId, status: "pending_payment", paymentStatus: "pending" }, { $set: { status: "test_paid", paymentStatus: "test_captured", razorpayPaymentId: payment.id, updatedAt: new Date() } }, { session });
          await customerCartCollection(database).deleteMany({ userId: user._id }, { session });
        });
      } finally {
        await session.endSession();
      }
      const confirmed = await orders.findOne({ _id: localOrderId, userId: user._id });
      if (!confirmed) throw new Error("Confirmed order is unavailable.");
      return { data: { order: publicOrder(confirmed), message: "This was a simulated test payment. No money was charged and no real order was placed." } };
    } catch (error) {
      app.log.error(error, "Payment verification failed");
      return reply.code(503).send({ error: { code: "PAYMENT_VERIFY_UNAVAILABLE", message: "We couldn’t confirm your payment yet. Your bag is still saved; check your order history shortly before trying again." } });
    }
  });

  app.post("/checkout/payment-failed", async (request, reply) => {
    const input = failPaymentSchema.safeParse(request.body);
    if (!input.success) return reply.code(400).send({ error: { code: "INVALID_ORDER", message: "That order could not be updated." } });
    try {
      const user = await getSessionUser(request, reply);
      if (!user) return reply.code(401).send({ error: { code: "AUTH_REQUIRED", message: "Sign in again to update your order." } });
      const result = await customerOrdersCollection(await getMongoDatabase()).updateOne(
        { _id: new ObjectId(input.data.orderId), userId: user._id, status: "pending_payment", paymentStatus: "pending" },
        { $set: { status: "payment_failed", paymentStatus: "failed", updatedAt: new Date() } },
      );
      return { data: { updated: result.modifiedCount > 0 } };
    } catch (error) {
      app.log.error(error, "Failed payment state update failed");
      return reply.code(503).send({ error: { code: "ORDER_UPDATE_UNAVAILABLE", message: "We couldn’t update that payment attempt." } });
    }
  });

  app.post<{ Params: { orderId: string } }>("/checkout/orders/:orderId/cancel", async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    const params = z.object({ orderId: z.string().regex(/^[a-f\d]{24}$/i) }).safeParse(request.params);
    if (!params.success) return reply.code(400).send({ error: { code: "INVALID_ORDER", message: "That order could not be found." } });
    try {
      const user = await getSessionUser(request, reply);
      if (!user) return reply.code(401).send({ error: { code: "AUTH_REQUIRED", message: "Sign in to cancel an order." } });
      const orders = customerOrdersCollection(await getMongoDatabase());
      const id = new ObjectId(params.data.orderId);
      const existing = await orders.findOne({ _id: id, userId: user._id });
      if (!existing) return reply.code(404).send({ error: { code: "ORDER_NOT_FOUND", message: "We couldn’t find this order." } });
      if (existing.status === "cancelled") return { data: { order: publicOrder(existing) } };
      if (!["pending_payment", "test_paid", "demo_order"].includes(existing.status)) return reply.code(409).send({ error: { code: "ORDER_NOT_CANCELLABLE", message: "This order can no longer be cancelled online. Please contact KORA support." } });
      const result = await orders.updateOne(
        { _id: id, userId: user._id, status: existing.status },
        { $set: { status: "cancelled", updatedAt: new Date() } },
      );
      if (!result.modifiedCount) return reply.code(409).send({ error: { code: "ORDER_STATUS_CHANGED", message: "This order changed while we were processing the cancellation. Refresh your orders and try again." } });
      const cancelled = await orders.findOne({ _id: id, userId: user._id });
      if (!cancelled) return reply.code(404).send({ error: { code: "ORDER_NOT_FOUND", message: "We couldn’t find this order." } });
      return { data: { order: publicOrder(cancelled) } };
    } catch (error) {
      app.log.error(error, "Order cancellation failed");
      return reply.code(503).send({ error: { code: "CANCEL_UNAVAILABLE", message: "We couldn’t cancel this order right now. Please try again." } });
    }
  });

  app.get("/checkout/orders", async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    try {
      const user = await getSessionUser(request, reply);
      if (!user) return reply.code(401).send({ error: { code: "AUTH_REQUIRED", message: "Sign in to view your orders." } });
      const collection = customerOrdersCollection(await getMongoDatabase());
      // A Razorpay order is only a payment attempt until verification succeeds.
      // Keep pending/failed attempts out of the customer's placed order history.
      const orders = await collection.find({ userId: user._id, status: { $in: ["test_paid", "paid", "stock_review"] } }).sort({ createdAt: -1 }).limit(50).toArray();
      for (const order of orders) {
        if (order.addressBookSynced) continue;
        try {
          const savedAddress = await persistCheckoutAddress(user._id, order.address);
          if (savedAddress) {
            await collection.updateOne({ _id: order._id, userId: user._id, addressBookSynced: { $ne: true } }, { $set: { address: savedAddress, addressBookSynced: true } });
            order.address = savedAddress;
            order.addressBookSynced = true;
          }
        } catch (addressError) {
          app.log.warn(addressError, "Could not sync an order address to the saved address book");
        }
      }
      return { data: { orders: orders.map(publicOrder) } };
    } catch (error) {
      app.log.error(error, "Order history load failed");
      return reply.code(503).send({ error: { code: "ORDERS_UNAVAILABLE", message: "We couldn’t load your orders. Please try again." } });
    }
  });
};
