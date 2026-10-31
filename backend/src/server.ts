import { buildApp } from "./app.js";
import { env } from "./config/env.js";
import { closeMongo } from "./db/mongodb.js";

const app = buildApp();

const start = async () => {
  try {
    await app.listen({ host: env.HOST, port: env.PORT });
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
};

const shutdown = async (signal: string) => {
  app.log.info(`Received ${signal}; shutting down.`);
  await app.close();
  await closeMongo();
  process.exit(0);
};

process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));

void start();
