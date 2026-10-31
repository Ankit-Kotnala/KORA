import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep dev output separate so a production build cannot invalidate the live dev server.
  distDir: process.env.NODE_ENV === "development" ? ".next-dev" : ".next",
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
};

export default nextConfig;
