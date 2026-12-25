import localFont from "next/font/local";

/**
 * IBM Plex Sans and IBM Plex Mono, self-hosted so the console works offline.
 * The Latin1 files cover English and are preloaded. The Latin2 files add
 * letters such as ł and ő, and the browser fetches them only when a page uses one.
 * Arrows, check marks, ≥ and ≤ are in neither file: use an icon or a word.
 */

export const plexSans = localFont({
  src: [
    { path: "./fonts/IBMPlexSans-Regular-Latin1.woff2", weight: "400", style: "normal" },
    { path: "./fonts/IBMPlexSans-Medium-Latin1.woff2", weight: "500", style: "normal" },
    { path: "./fonts/IBMPlexSans-SemiBold-Latin1.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-plex-sans",
  display: "swap",
  fallback: ["Arial"],
});

export const plexSansExtended = localFont({
  src: [
    { path: "./fonts/IBMPlexSans-Regular-Latin2.woff2", weight: "400", style: "normal" },
    { path: "./fonts/IBMPlexSans-Medium-Latin2.woff2", weight: "500", style: "normal" },
    { path: "./fonts/IBMPlexSans-SemiBold-Latin2.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-plex-sans-extended",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0100-024F, U+0259, U+1E00-1EFF, U+20A0-20AB, U+20AD-20CF" }],
});

export const plexMono = localFont({
  src: [
    { path: "./fonts/IBMPlexMono-Regular-Latin1.woff2", weight: "400", style: "normal" },
    { path: "./fonts/IBMPlexMono-Medium-Latin1.woff2", weight: "500", style: "normal" },
    { path: "./fonts/IBMPlexMono-SemiBold-Latin1.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-plex-mono",
  display: "swap",
  adjustFontFallback: false,
  fallback: ["ui-monospace", "Menlo", "Consolas", "monospace"],
});

export const fontVariables = [plexSans.variable, plexSansExtended.variable, plexMono.variable].join(" ");
