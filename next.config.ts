import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  distDir: process.env.CONVENE_BUILD_DIST_DIR || ".next",
  devIndicators: false,
  poweredByHeader: false,
  experimental: {
    agentFeedback: true,
    // Inline the (small) stylesheet into the HTML so it no longer blocks first paint.
    inlineCss: true,
    ...(process.env.CONVENE_BUILD_DIST_DIR ? { cpus: 1 } : {}),
    ...(process.env.CONVENE_BUILD_DIST_DIR ? { staticGenerationMaxConcurrency: 1 } : {}),
  },
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    formats: ["image/avif", "image/webp"],
    // 60 is used only for the dimmed hero artwork; everything else uses the default 75.
    qualities: [60, 75],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    localPatterns: [
      { pathname: "/**", search: "" },
      // Event images carry a ?v=<updatedAt> version so edits bust caches.
      { pathname: "/event-images/**" },
    ],
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        source: "/:file(.+\\.(?:webp|png|jpg|jpeg|svg|ico))",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }],
      },
    ];
  },
};

export default nextConfig;
