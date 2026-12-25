import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { geistMono, inter } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "PulseDesk", template: "%s | PulseDesk" },
  description: "Answers every missed call and web lead in seconds, and books the job.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#09090b",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${geistMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
