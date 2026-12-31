import path from "node:path";
import type { NextConfig } from "next";

const developing = process.env.NODE_ENV === "development";

/**
 * What a page may load. Everything comes from the app itself. blob: and data:
 * are files made in the browser: the PDF of a quote, a preview, a logo.
 *
 * Next writes its own start-up scripts into the page, and styles are set on
 * elements, so inline code has to be allowed. Pages stay static that way. No
 * text of a request or a quote is ever put into a page as HTML, see
 * src/lib/export/html.ts for the one place that writes any.
 */
const PAGE_POLICY = {
  "default-src": "'self'",
  // The PDF engine is WebAssembly. Only the development build needs eval.
  "script-src": `'self' 'unsafe-inline' 'wasm-unsafe-eval'${developing ? " 'unsafe-eval'" : ""}`,
  "style-src": "'self' 'unsafe-inline'",
  "img-src": "'self' blob: data:",
  "font-src": "'self' data:",
  "connect-src": `'self' blob: data:${developing ? " ws:" : ""}`,
  "worker-src": "'self' blob:",
  "frame-src": "'self' blob:",
  "object-src": "'none'",
  "base-uri": "'self'",
  "form-action": "'self'",
  "frame-ancestors": "'self'",
};

/** Answers of the API are data. The one web page among them brings its styles and pictures along. */
const API_POLICY = {
  "default-src": "'none'",
  "style-src": "'unsafe-inline'",
  "font-src": "data:",
  "img-src": "data:",
  "base-uri": "'none'",
  "form-action": "'none'",
  "frame-ancestors": "'none'",
};

const policy = (rules: Record<string, string>) => ({
  key: "Content-Security-Policy",
  value: Object.entries(rules)
    .map(([name, sources]) => `${name} ${sources}`)
    .join("; "),
});

const SAFETY = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "same-origin" },
  { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  // Browsers only take this to heart over https.
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
];

/**
 * What an address may be made of: characters as they are, or the bytes of UTF-8
 * behind percent signs. On anything else Next gives up before it gets to a route.
 */
const MORE = "%[89ABab][0-9A-Fa-f]";
const READABLE = [
  "[^%]",
  "%[0-7][0-9A-Fa-f]",
  `%(?:[Cc][2-9A-Fa-f]|[Dd][0-9A-Fa-f])${MORE}`,
  `%[Ee]0%[ABab][0-9A-Fa-f]${MORE}`,
  `%[Ee][1-9A-CEFa-cef]${MORE}${MORE}`,
  `%[Ee][Dd]%[89][0-9A-Fa-f]${MORE}`,
  `%[Ff]0%[9ABab][0-9A-Fa-f]${MORE}${MORE}`,
  `%[Ff][1-3]${MORE}${MORE}${MORE}`,
  `%[Ff]4%8[0-9A-Fa-f]${MORE}${MORE}`,
].join("|");

const nextConfig: NextConfig = {
  // The app ships as its own project, so pin the workspace root to this folder
  // instead of letting Next walk up the tree looking for a lockfile.
  turbopack: {
    root: path.join(__dirname),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // It sat on top of the menu in the lower corner.
  devIndicators: false,
  poweredByHeader: false,
  // These find their own files next to their code: the sandbox database is WebAssembly.
  serverExternalPackages: ["@electric-sql/pglite", "postgres"],
  // Read by path while running, so the build cannot see that they are needed.
  outputFileTracingIncludes: {
    "/api/**": [
      "./drizzle/**/*",
      "./public/fonts/**/*",
      "./node_modules/@electric-sql/pglite/dist/*.{wasm,data}",
    ],
  },
  // To the route that says what is wrong with them.
  rewrites: async () => ({
    beforeFiles: [{ source: `/api/v1/((?!(?:${READABLE})*$).*)`, destination: "/api/v1/unreadable" }],
    afterFiles: [],
    fallback: [],
  }),
  headers: async () => [
    { source: "/((?!api/).*)", headers: [policy(PAGE_POLICY), ...SAFETY] },
    { source: "/api/:path*", headers: [policy(API_POLICY), ...SAFETY] },
  ],
};

export default nextConfig;
