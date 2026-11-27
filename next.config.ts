import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: process.env.CONVENE_BUILD_DIST_DIR || ".next",
  devIndicators: false,
  experimental: {
    agentFeedback: true,
    ...(process.env.CONVENE_BUILD_DIST_DIR ? { cpus: 1 } : {}),
    ...(process.env.CONVENE_BUILD_DIST_DIR ? { staticGenerationMaxConcurrency: 1 } : {}),
  },
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
