import type { Metadata, Viewport } from "next";
import { AppShell } from "@/components/shell/app-shell";
import { FONTS } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "OrderDesk Pro", template: "%s | OrderDesk Pro" },
  description:
    "Turns messy emailed and PDF requests into priced, margin-checked orders for parts distributors.",
};

export const viewport: Viewport = { themeColor: "#f8fafc" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={FONTS}>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
