import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import fastify from "fastify";

import { env } from "./config/env.js";
import { authRoutes } from "./modules/auth/auth.routes.js";
import { catalogRoutes } from "./modules/catalog/catalog.routes.js";
import { customOrderRoutes } from "./modules/custom-orders/custom-orders.routes.js";

export function buildApp() {
  const app = fastify({ logger: true });

  app.register(cookie);
  app.register(helmet);
  app.register(cors, {
    origin: env.FRONTEND_ORIGIN,
    credentials: true,
  });

  app.get("/health", async () => ({
    status: "ok",
    service: "mybusiprod-api",
    timestamp: new Date().toISOString(),
  }));

  app.register(catalogRoutes, { prefix: "/api/v1" });
  app.register(customOrderRoutes, { prefix: "/api/v1" });
  app.register(authRoutes, { prefix: "/api/v1" });

  return app;
}
