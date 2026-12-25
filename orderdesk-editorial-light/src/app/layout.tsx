import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { AppShell } from "@/components/shell/app-shell";
import "./globals.css";

const publicSans = localFont({
  variable: "--font-public-sans",
  display: "swap",
  src: [
    { path: "../fonts/public-sans-latin-wght-normal.woff2", weight: "100 900", style: "normal" },
    { path: "../fonts/public-sans-latin-wght-italic.woff2", weight: "100 900", style: "italic" },
  ],
});

const sourceSerif = localFont({
  variable: "--font-source-serif",
  display: "swap",
  src: [
    { path: "../fonts/source-serif-4-latin-normal.woff2", weight: "200 900", style: "normal" },
    { path: "../fonts/source-serif-4-latin-italic.woff2", weight: "200 900", style: "italic" },
  ],
});

export const metadata: Metadata = {
  title: { default: "OrderDesk Pro", template: "%s | OrderDesk Pro" },
  description:
    "Turns messy emailed and PDF requests into priced, margin-checked orders for parts distributors.",
};

export const viewport: Viewport = { themeColor: "#f8fafc" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${publicSans.variable} ${sourceSerif.variable}`}>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
