import { createHash, randomBytes } from "node:crypto";

import { Collection, Db, MongoClient, ObjectId } from "mongodb";

import { env } from "../config/env.js";

export type UserDocument = {
  _id: ObjectId;
  email: string;
  name: string;
  phone?: string;
  addresses?: DeliveryAddressDocument[];
  passwordHash?: string;
  googleSub?: string;
  createdAt: Date;
  updatedAt: Date;
};

export type DeliveryAddressDocument = {
  id: string;
  label?: "Home" | "Work" | "Other";
  recipient: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  pincode: string;
  landmark: string;
  isDefault: boolean;
};

export type SessionDocument = {
  _id?: ObjectId;
  tokenHash: string;
  userId: ObjectId;
  expiresAt: Date;
  createdAt: Date;
};

export type CustomerCartLineDocument = {
  _id?: ObjectId;
  userId: ObjectId;
  productId: string;
  size: string;
  quantity: number;
  custom?: { fit: "straight" | "relaxed" | "wide"; price: number };
  createdAt: Date;
  updatedAt: Date;
};

export type CustomerSavedItemDocument = {
  _id?: ObjectId;
  userId: ObjectId;
  productId: string;
  createdAt: Date;
};

export type NewsletterSignupDocument = {
  _id?: ObjectId;
  email: string;
  status: "pending" | "subscribed" | "unsubscribed";
  source: "website";
  createdAt: Date;
  updatedAt: Date;
};

export type CustomFitQuoteDocument = {
  _id?: ObjectId;
  quoteId: string;
  userId: ObjectId;
  fit: "straight" | "relaxed" | "wide";
  measurements: { waist: number; seat: number; thigh: number; inseam: number };
  adjustments: { seat: number; thigh: number; rise: number; length: number };
  pricePaise: number;
  leadTimeBusinessDays: { min: number; max: number };
  createdAt: Date;
  expiresAt: Date;
};

export type CustomerOrderDocument = {
  _id?: ObjectId;
  orderNumber: string;
  userId: ObjectId;
  status: "pending_payment" | "test_paid" | "demo_order" | "paid" | "payment_failed" | "stock_review" | "cancelled";
  paymentStatus: "pending" | "test_captured" | "demo_completed" | "captured" | "failed" | "not_applicable";
  paymentProvider: "razorpay" | "demo";
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  items: { productId: string; name: string; size: string; quantity: number; unitPricePaise: number }[];
  address: DeliveryAddressDocument;
  addressBookSynced?: boolean;
  subtotalPaise: number;
  shippingPaise: number;
  taxPaise: number;
  taxIncluded: boolean;
  totalPaise: number;
  couponCode?: string;
  discountPaise?: number;
  couponPercentOff?: number;
  currency: "INR";
  createdAt: Date;
  updatedAt: Date;
};

export type OperationsProductDocument = {
  _id?: ObjectId;
  productId: string;
  name: string;
  category: "Jeans" | "Trousers" | "Chinos" | "Shorts";
  description: string;
  pricePaise: number;
  variants: { size: string; stock: number }[];
  supplier: string;
  qualityStatus: "pending" | "approved" | "rejected";
  qualityNotes: string;
  createdAt: Date;
  updatedAt: Date;
  updatedBy: ObjectId;
};

export type OperationsDiscountDocument = {
  _id?: ObjectId;
  code: string;
  percentOff: number;
  firstOrderOnly: boolean;
  oncePerCustomer: boolean;
  maxRedemptions: number | null;
  startsAt: Date | null;
  endsAt: Date | null;
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
  updatedBy: ObjectId;
};

let client: MongoClient | null = null;
let database: Db | null = null;
let indexesReady = false;

export function isMongoConfigured() {
  return Boolean(env.MONGODB_URI && env.MONGODB_DATABASE);
}

export async function getMongoDatabase() {
  if (!isMongoConfigured()) {
    throw new Error("MongoDB is not configured. Set MONGODB_URI and MONGODB_DATABASE.");
  }

  if (!client || !database) {
    client = new MongoClient(env.MONGODB_URI!, {
      appName: "form-01-api",
      serverSelectionTimeoutMS: 5000,
    });
    await client.connect();
    database = client.db(env.MONGODB_DATABASE);
  }

  if (!indexesReady) {
    await Promise.all([
      usersCollection(database).createIndex({ email: 1 }, { unique: true }),
      usersCollection(database).createIndex({ googleSub: 1 }, { unique: true, sparse: true }),
      sessionsCollection(database).createIndex({ tokenHash: 1 }, { unique: true }),
      sessionsCollection(database).createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      customerCartCollection(database).createIndex({ userId: 1, productId: 1, size: 1 }, { unique: true }),
      customerCartCollection(database).createIndex({ userId: 1 }),
      customerSavedItemsCollection(database).createIndex({ userId: 1, productId: 1 }, { unique: true }),
      customerSavedItemsCollection(database).createIndex({ userId: 1 }),
      newsletterSignupsCollection(database).createIndex({ email: 1 }, { unique: true }),
      customFitQuotesCollection(database).createIndex({ quoteId: 1 }, { unique: true }),
      customFitQuotesCollection(database).createIndex({ userId: 1, createdAt: -1 }),
      operationsProductsCollection(database).createIndex({ productId: 1 }, { unique: true }),
      operationsDiscountsCollection(database).createIndex({ code: 1 }, { unique: true }),
      customerOrdersCollection(database).createIndex({ userId: 1, createdAt: -1 }),
      customerOrdersCollection(database).createIndex({ razorpayOrderId: 1 }, { unique: true }),
      customerOrdersCollection(database).createIndex({ orderNumber: 1 }, { unique: true }),
    ]);
    indexesReady = true;
  }

  return database;
}

export function getMongoClient() {
  if (!client) throw new Error("MongoDB client is not connected.");
  return client;
}

export function usersCollection(db: Db): Collection<UserDocument> {
  return db.collection<UserDocument>("users");
}

export function sessionsCollection(db: Db): Collection<SessionDocument> {
  return db.collection<SessionDocument>("sessions");
}

export function customerCartCollection(db: Db): Collection<CustomerCartLineDocument> {
  return db.collection<CustomerCartLineDocument>("customer_carts");
}

export function customerSavedItemsCollection(db: Db): Collection<CustomerSavedItemDocument> {
  return db.collection<CustomerSavedItemDocument>("customer_saved_items");
}

export function newsletterSignupsCollection(db: Db): Collection<NewsletterSignupDocument> {
  return db.collection<NewsletterSignupDocument>("newsletter_signups");
}

export function customFitQuotesCollection(db: Db): Collection<CustomFitQuoteDocument> {
  return db.collection<CustomFitQuoteDocument>("custom_fit_quotes");
}

export function customerOrdersCollection(db: Db): Collection<CustomerOrderDocument> {
  return db.collection<CustomerOrderDocument>("orders");
}

export function operationsProductsCollection(db: Db): Collection<OperationsProductDocument> {
  return db.collection<OperationsProductDocument>("operations_products");
}

export function operationsDiscountsCollection(db: Db): Collection<OperationsDiscountDocument> {
  return db.collection<OperationsDiscountDocument>("operations_discounts");
}

export function createSessionToken() {
  return randomBytes(32).toString("hex");
}

export function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function closeMongo() {
  if (client) {
    await client.close();
    client = null;
    database = null;
    indexesReady = false;
  }
}
