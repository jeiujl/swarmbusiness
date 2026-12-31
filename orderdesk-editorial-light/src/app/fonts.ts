import localFont from "next/font/local";

const publicSans = localFont({
  variable: "--font-public-sans",
  display: "swap",
  src: [
    { path: "../fonts/public-sans-latin-wght-normal.woff2", weight: "100 900", style: "normal" },
    // For their own words on a quote.
    { path: "../fonts/public-sans-latin-wght-italic.woff2", weight: "100 900", style: "italic" },
  ],
});

/** For what contractors wrote. No italics: nothing is set in them, and every page would load 130 kB more. */
const sourceSerif = localFont({
  variable: "--font-source-serif",
  display: "swap",
  src: [{ path: "../fonts/source-serif-4-latin-normal.woff2", weight: "200 900", style: "normal" }],
});

/** For the html element. */
export const FONTS = `${publicSans.variable} ${sourceSerif.variable}`;
