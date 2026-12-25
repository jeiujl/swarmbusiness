import type { Metadata, Viewport } from "next";
import { ConsoleShell } from "@/components/shell/console-shell";
import { PANELS_SCRIPT } from "@/components/shell/panels-script";
import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "SpendGuard", template: "%s | SpendGuard" },
  description:
    "A spend firewall and approval console for companies whose AI agents can buy things. " +
    "Every purchase is checked before money moves.",
};

export const viewport: Viewport = {
  themeColor: "#16181d",
  colorScheme: "dark",
  // Lets the bottom tabs reach the edge of a phone and keep clear of its home bar.
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={fontVariables} data-panels="graphite" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PANELS_SCRIPT }} />
      </head>
      <body>
        <ConsoleShell>{children}</ConsoleShell>
      </body>
    </html>
  );
}
