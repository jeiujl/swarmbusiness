import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

/**
 * The browser is only allowed to talk to this app's own origin. That is the
 * hard version of the draft-only promise: even a bug or a bad dependency in the
 * page could not reach Instagram, because `connect-src 'self'` blocks it.
 * (Dev needs eval and websockets for hot reload, so those are dev-only.)
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self'${isDev ? " ws: wss:" : ""}`,
  "frame-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  // Lets parallel dev servers and CI jobs build into their own folder. Next
  // writes that folder's name into the tsconfig, so those runs use a side file.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  typescript: { tsconfigPath: process.env.NEXT_DIST_DIR ? "tsconfig.local.json" : "tsconfig.json" },
  allowedDevOrigins: ["127.0.0.1"],
  poweredByHeader: false,
  // Keep `next dev` from writing instructions for AI tools into this repo.
  agentRules: false,
  experimental: { agentUpgrade: false },
  reactStrictMode: true,
  // The Skills Library renders these files, so a deployment has to carry them.
  outputFileTracingIncludes: {
    "/skills": ["./.claude/skills/**/*"],
    "/skills/[slug]": ["./.claude/skills/**/*"],
    "/api/**/*": ["./.claude/skills/**/*", "./drizzle/**/*"],
  },
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
