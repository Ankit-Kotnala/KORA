import { createHash, randomBytes } from "node:crypto";

import { Collection, Db, MongoClient, ObjectId } from "mongodb";

import { env } from "../config/env.js";

export type UserDocument = {
  _id: ObjectId;
  email: string;
  name: string;
  passwordHash?: string;
  googleSub?: string;
  createdAt: Date;
  updatedAt: Date;
};

export type SessionDocument = {
  _id?: ObjectId;
  tokenHash: string;
  userId: ObjectId;
  expiresAt: Date;
  createdAt: Date;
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
    ]);
    indexesReady = true;
  }

  return database;
}

export function usersCollection(db: Db): Collection<UserDocument> {
  return db.collection<UserDocument>("users");
}

export function sessionsCollection(db: Db): Collection<SessionDocument> {
  return db.collection<SessionDocument>("sessions");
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
