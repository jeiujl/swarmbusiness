import type { Metadata, Viewport } from "next";
import { AppShell } from "@/components/shell/app-shell";
import { FeatureOverlays } from "@/features/overlays";
import { PlaybackDriver } from "@/features/simulator/playback";
import { barlow, inter, robotoMono } from "@/lib/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "RingBack", template: "%s | RingBack" },
  description:
    "RingBack texts back every missed call in seconds, qualifies the job and puts it on the board. Simulated demo for plumbing, HVAC and roofing shops.",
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
