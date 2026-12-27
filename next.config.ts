import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // pg is a Node-only package; keep it out of the bundle.
  serverExternalPackages: ["pg"],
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
