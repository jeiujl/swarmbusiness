import localFont from "next/font/local";

/** Self-hosted so the build never depends on a font CDN. Licences: src/app/fonts/LICENSES.txt */

export const barlow = localFont({
  src: [
    { path: "../app/fonts/barlow-condensed-latin-500-normal.woff2", weight: "500" },
    { path: "../app/fonts/barlow-condensed-latin-600-normal.woff2", weight: "600" },
    { path: "../app/fonts/barlow-condensed-latin-700-normal.woff2", weight: "700" },
  ],
  variable: "--font-barlow",
  display: "swap",
  fallback: ["Arial Narrow", "Roboto Condensed", "sans-serif"],
});

export const inter = localFont({
  src: "../app/fonts/inter-latin-wght-normal.woff2",
  weight: "100 900",
  variable: "--font-inter",
  display: "swap",
  fallback: ["system-ui", "Segoe UI", "sans-serif"],
});

export const robotoMono = localFont({
  src: "../app/fonts/roboto-mono-latin-wght-normal.woff2",
  weight: "100 700",
  variable: "--font-roboto-mono",
  display: "swap",
  fallback: ["ui-monospace", "Menlo", "monospace"],
});
