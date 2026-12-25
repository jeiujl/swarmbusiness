import localFont from "next/font/local";

export const fraunces = localFont({
  src: "./fraunces.woff2",
  weight: "100 900",
  variable: "--font-fraunces",
  display: "swap",
  fallback: ["Georgia", "serif"],
});

/** Italics label water on the map, as printed charts do. Not used anywhere else. */
export const frauncesItalic = localFont({
  src: "./fraunces-italic.woff2",
  weight: "100 900",
  style: "italic",
  variable: "--font-fraunces-italic",
  display: "swap",
  preload: false,
  fallback: ["Georgia", "serif"],
});

export const inter = localFont({
  src: "./inter.woff2",
  weight: "100 900",
  variable: "--font-inter",
  display: "swap",
  fallback: ["system-ui", "sans-serif"],
});

export const plexMono = localFont({
  src: [
    { path: "./plex-mono-400.woff2", weight: "400" },
    { path: "./plex-mono-500.woff2", weight: "500" },
    { path: "./plex-mono-600.woff2", weight: "600" },
  ],
  variable: "--font-plex-mono",
  display: "swap",
  fallback: ["ui-monospace", "monospace"],
});
