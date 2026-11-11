import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

import { env } from "../../config/env.js";

// This adapter is limited to test credentials until orders, stock reservations,
// durable webhook processing and reconciliation are implemented and reviewed.
function testCredentials() {
  if (!env.RAZORPAY_KEY_ID?.startsWith("rzp_test_") || !env.RAZORPAY_KEY_SECRET) {
    throw new Error("Razorpay test credentials are not configured.");
  }
  return { id: env.RAZORPAY_KEY_ID, secret: env.RAZORPAY_KEY_SECRET };
}

export function hasRazorpayTestCredentials() {
  return Boolean(env.RAZORPAY_KEY_ID?.startsWith("rzp_test_") && env.RAZORPAY_KEY_SECRET);
}

function matchesSignature(expected: Buffer, provided: string) {
  if (!/^[a-fA-F0-9]{64}$/.test(provided)) return false;
  const received = Buffer.from(provided, "hex");
  return received.length === expected.length && timingSafeEqual(received, expected);
}

async function razorpayRequest(path: string, options: RequestInit = {}) {
  const credentials = testCredentials();
  const response = await fetch(`https://api.razorpay.com/v1${path}`, {
    ...options,
    signal: AbortSignal.timeout(15_000),
    headers: {
      Authorization: `Basic ${Buffer.from(`${credentials.id}:${credentials.secret}`).toString("base64")}`,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
  });
  if (!response.ok) throw new Error(`Razorpay request failed (${response.status}).`);
  return response.json();
}

const providerOrderSchema = z.object({ id: z.string().regex(/^order_[A-Za-z0-9]+$/), amount: z.number().int().positive(), currency: z.literal("INR"), receipt: z.string() });
const providerPaymentSchema = z.object({ id: z.string().regex(/^pay_[A-Za-z0-9]+$/), order_id: z.string().nullable(), amount: z.number().int().nonnegative(), currency: z.string(), status: z.string() });

export async function createRazorpayTestOrder(amountPaise: number, receipt: string) {
  z.number().int().positive().safe().parse(amountPaise);
  z.string().min(1).max(40).regex(/^[A-Za-z0-9_-]+$/).parse(receipt);
  const order = providerOrderSchema.parse(await razorpayRequest("/orders", { method: "POST", body: JSON.stringify({ amount: amountPaise, currency: "INR", receipt }) }));
  if (order.amount !== amountPaise || order.receipt !== receipt) throw new Error("Razorpay returned unexpected order details.");
  return order;
}

export async function fetchRazorpayTestPayment(paymentId: string) {
  z.string().regex(/^pay_[A-Za-z0-9]+$/).parse(paymentId);
  return providerPaymentSchema.parse(await razorpayRequest(`/payments/${paymentId}`));
}

export function getRazorpayTestKeyId() {
  return testCredentials().id;
}

// expectedOrderId must come from the server's order record, not the browser.
export function verifyRazorpayCheckoutSignature(expectedOrderId: string, paymentId: string, signature: string) {
  const { secret } = testCredentials();
  const expected = createHmac("sha256", secret).update(`${expectedOrderId}|${paymentId}`).digest();
  return matchesSignature(expected, signature);
}

// Call this with the original request bytes before parsing JSON.
export function verifyRazorpayWebhookSignature(rawBody: Buffer, signature: string) {
  if (!env.RAZORPAY_WEBHOOK_SECRET) throw new Error("Razorpay webhook secret is not configured.");
  const expected = createHmac("sha256", env.RAZORPAY_WEBHOOK_SECRET).update(rawBody).digest();
  return matchesSignature(expected, signature);
}
