import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import fastify from "fastify";

import { env } from "./config/env.js";
import { authRoutes } from "./modules/auth/auth.routes.js";
import { catalogRoutes } from "./modules/catalog/catalog.routes.js";
import { customOrderRoutes } from "./modules/custom-orders/custom-orders.routes.js";
import { storeRoutes } from "./modules/store/store.routes.js";
import { newsletterRoutes } from "./modules/newsletter/newsletter.routes.js";
import { adminRoutes } from "./modules/admin/admin.routes.js";
import { checkoutRoutes } from "./modules/checkout/checkout.routes.js";

export function buildApp() {
  const app = fastify({
    logger: {
      serializers: {
        req(request) {
          return {
            method: request.method,
            // OAuth codes and state arrive in the callback query string.
            url: request.url.split("?")[0],
            hostname: request.hostname,
            remoteAddress: request.ip,
          };
        },
      },
    },
  });

  app.register(cookie);
  app.register(helmet);
  app.register(cors, {
    origin: env.FRONTEND_ORIGIN,
    credentials: true,
    methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  });

  app.get("/health", async () => ({
    status: "ok",
    service: "kora-api",
    timestamp: new Date().toISOString(),
  }));

  app.register(catalogRoutes, { prefix: "/api/v1" });
  app.register(customOrderRoutes, { prefix: "/api/v1" });
  app.register(storeRoutes, { prefix: "/api/v1" });
  app.register(newsletterRoutes, { prefix: "/api/v1" });
  app.register(adminRoutes, { prefix: "/api/v1" });
  app.register(checkoutRoutes, { prefix: "/api/v1" });
  app.register(authRoutes, { prefix: "/api/v1" });

  return app;
}
