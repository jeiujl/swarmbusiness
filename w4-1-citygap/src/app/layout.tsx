import type { Metadata, Viewport } from "next";
import { AppBoot } from "@/components/shell/app-boot";
import { AppHeader } from "@/components/shell/app-header";
import { THEME_SCRIPT } from "@/components/shell/theme-script";
import { Toaster } from "@/components/ui";
import { fraunces, frauncesItalic, inter, plexMono } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "CityGap", template: "%s | CityGap" },
  description:
    "Find the businesses a neighborhood is missing, then test them inside a vacant storefront.",
  applicationName: "CityGap",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f1ea" },
    { media: "(prefers-color-scheme: dark)", color: "#111c34" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en-CA"
      data-theme="day"
      /* The script below may change data-theme before React starts. */
      suppressHydrationWarning
      className={`${fraunces.variable} ${frauncesItalic.variable} ${inter.variable} ${plexMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only z-50 rounded-sm bg-ink text-on-ink focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:px-4 focus:py-2"
        >
          Skip to content
        </a>
        <AppBoot />
        <AppHeader />
        <main id="main" tabIndex={-1} className="flex min-h-0 flex-1 flex-col outline-none">
          {children}
        </main>
        <Toaster />
      </body>
    </html>
  );
}
