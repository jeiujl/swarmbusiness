import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The app ships as its own project, so pin the workspace root to this folder
  // instead of letting Next walk up the tree looking for a lockfile.
  turbopack: {
    root: path.join(__dirname),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
