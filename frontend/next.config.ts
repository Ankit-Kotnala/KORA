import type { NextConfig } from "next";

const apiServerUrl = process.env.KORA_API_SERVER_URL?.replace(/\/$/, "");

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
  async rewrites() {
    if (!apiServerUrl) return [];
    return [
      { source: "/api/:path*", destination: `${apiServerUrl}/api/:path*` },
      { source: "/health", destination: `${apiServerUrl}/health` },
    ];
  },
};

export default nextConfig;
