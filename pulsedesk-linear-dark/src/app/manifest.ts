import type { MetadataRoute } from "next";
import { COLORS, DESCRIPTION, NAME } from "@/components/shell/brand";
import { ROUTES } from "@/lib/routes";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: NAME,
    short_name: NAME,
    description: DESCRIPTION,
    start_url: ROUTES.overview,
    display: "standalone",
    background_color: COLORS.canvas,
    theme_color: COLORS.canvas,
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon/192", sizes: "192x192", type: "image/png" },
      { src: "/apple-icon/512", sizes: "512x512", type: "image/png" },
      { src: "/apple-icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Simulator", url: ROUTES.simulator },
      { name: "Call script", url: ROUTES.scripts },
    ],
  };
}
