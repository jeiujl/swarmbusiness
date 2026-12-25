import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { COLORS, DESCRIPTION, NAME } from "@/components/shell/brand";
import { geistMono, inter } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  /* The picture in a link preview needs a full address. Vercel supplies one; elsewhere, set SITE_URL. */
  metadataBase: process.env.SITE_URL ? new URL(process.env.SITE_URL) : null,
  title: { default: NAME, template: `%s | ${NAME}` },
  description: DESCRIPTION,
  openGraph: { type: "website", siteName: NAME, title: NAME, description: DESCRIPTION },
  twitter: { card: "summary_large_image" },
  appleWebApp: { title: NAME, statusBarStyle: "black" },
  /* iPhones would turn every sample phone number into a blue link that dials it. */
  formatDetection: { telephone: false, address: false, email: false, date: false },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: COLORS.canvas,
  colorScheme: "dark",
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${geistMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
