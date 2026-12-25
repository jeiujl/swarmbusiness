import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets several dev servers or builds run side by side without sharing a cache.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  cacheComponents: true,
  partialPrefetching: true,
  devIndicators: false,
  experimental: {
    // On by default since 16.5.0, and it can abort a long `next dev` session with
    // "task was collected by GC". Worth trying again after an upgrade.
    turbopackGc: false,
  },
  poweredByHeader: false,
  turbopack: {
    root: __dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
