"use client";

import { useEffect, useState } from "react";
import { toast } from "@/components/ui";
import { loadBasemap } from "@/lib/data";
import type { Basemap, Station } from "@/lib/geo";
import { useDataStore } from "@/lib/state";
import { isToronto } from "./sheet";

export interface BasemapLayers {
  basemap: Basemap;
  stations: Station[];
}

let loading: Promise<BasemapLayers> | null = null;

/** Toronto's drawn layers, loaded once per visit. null until they arrive, and for any other city. */
export function useBasemap(): BasemapLayers | null {
  const elsewhere = useDataStore(({ model }) => model !== null && !isToronto(model));
  const [layers, setLayers] = useState<BasemapLayers | null>(null);
  useEffect(() => {
    if (elsewhere) return;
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
  }, [elsewhere]);
  return elsewhere ? null : layers;
}
