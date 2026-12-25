"use client";

import { useEffect, useState } from "react";
import { toast } from "@/components/ui";
import { loadBasemap } from "@/lib/data";
import type { Basemap, Station } from "@/lib/geo";

export interface BasemapLayers {
  basemap: Basemap;
  stations: Station[];
}

let loading: Promise<BasemapLayers> | null = null;

/** Toronto's drawn layers, loaded once per visit. null until they arrive, or if they cannot load. */
export function useBasemap(): BasemapLayers | null {
  const [layers, setLayers] = useState<BasemapLayers | null>(null);
  useEffect(() => {
    let current = true;
    loading ??= loadBasemap();
    loading.then(
      (loaded) => {
        if (current) setLayers(loaded);
      },
      () => {
        loading = null;
        if (current) {
          toast("The streets could not be loaded. Reload the page to draw them.", {
            tone: "error",
          });
        }
      },
    );
    return () => {
      current = false;
    };
  }, []);
  return layers;
}
