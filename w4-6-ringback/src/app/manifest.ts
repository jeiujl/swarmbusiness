import type { MetadataRoute } from "next";

/** Lets a rep keep the demo on a phone's home screen, where it opens without the browser around it. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "RingBack",
    short_name: "RingBack",
    description: "Missed-call recovery for home-service businesses. Simulated demo.",
    start_url: "/",
    display: "standalone",
    background_color: "#0d1b2a",
    theme_color: "#0d1b2a",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
