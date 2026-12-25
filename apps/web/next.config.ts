import { createMDX } from "fumadocs-mdx/next";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  experimental: { agentUpgrade: false },
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  images: { remotePatterns: [{ protocol: "https", hostname: "i.ytimg.com" }] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

const withMDX = createMDX({ macro: { include: ["src/features/docs/source.ts"] } });

export default withMDX(nextConfig);
