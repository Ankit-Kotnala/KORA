import type { FastifyPluginAsync } from "fastify";

import { fitGuides, fits, products } from "./catalog.data.js";

export const catalogRoutes: FastifyPluginAsync = async (app) => {
  app.get("/catalog", async () => ({
    data: { fits, fitGuides, products },
    meta: { source: "catalog-seed", version: 1 },
  }));

  app.get<{ Params: { slug: string } }>("/catalog/fits/:slug", async (request, reply) => {
    const fit = fits.find((item) => item.slug === request.params.slug);

    if (!fit) {
      return reply.code(404).send({ error: { code: "FIT_NOT_FOUND", message: "Fit not found." } });
    }

    return { data: fit };
  });
};
