import localFont from "next/font/local";

/** Self-hosted, so a build needs no network and a visit leaks nothing. */
export const display = localFont({
  src: [
    { path: "../fonts/fraunces-variable.woff2", style: "normal" },
    { path: "../fonts/fraunces-variable-italic.woff2", style: "italic" },
  ],
  weight: "100 900",
  variable: "--font-fraunces",
  display: "swap",
  adjustFontFallback: "Times New Roman",
});

export const sans = localFont({
  src: "../fonts/inter-variable.woff2",
  weight: "100 900",
  variable: "--font-inter",
  display: "swap",
});

export const mono = localFont({
  src: "../fonts/geist-mono-variable.woff2",
  weight: "100 900",
  variable: "--font-geist-mono",
  display: "swap",
  adjustFontFallback: false,
});
