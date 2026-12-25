import type { Metadata, Viewport } from "next";
import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "SpendGuard", template: "%s | SpendGuard" },
  description:
    "A spend firewall and approval console for companies whose AI agents can buy things. Every purchase is checked before money moves.",
};

export const viewport: Viewport = {
  themeColor: "#16181d",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={fontVariables} data-panels="graphite" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
