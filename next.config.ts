import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Search API must always hit live upstreams; disable Cache Components.
  cacheComponents: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
