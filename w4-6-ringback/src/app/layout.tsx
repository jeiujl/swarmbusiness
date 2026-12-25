import type { Metadata, Viewport } from "next";
import { AppShell } from "@/components/shell/app-shell";
import { FeatureOverlays } from "@/features/overlays";
import { PlaybackDriver } from "@/features/simulator/playback";
import { barlow, inter, robotoMono } from "@/lib/fonts";
import { siteUrl } from "@/lib/site";
import "./globals.css";

const description =
  "RingBack texts back every missed call in seconds, qualifies the job and puts it on the board. Simulated demo for plumbing, HVAC and roofing shops.";

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: { default: "RingBack", template: "%s | RingBack" },
  description,
  // What a prospect sees when a rep texts them the link. The picture is opengraph-image.png.
  openGraph: { title: "RingBack", description, siteName: "RingBack", type: "website" },
  twitter: { card: "summary_large_image" },
  appleWebApp: { title: "RingBack", statusBarStyle: "black" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#0d1b2a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${barlow.variable} ${inter.variable} ${robotoMono.variable}`}>
      <body>
        <AppShell>{children}</AppShell>
        <PlaybackDriver />
        <FeatureOverlays />
      </body>
    </html>
  );
}
