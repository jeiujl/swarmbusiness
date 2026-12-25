"use client";

import { useEffect, useState } from "react";
import { loadBasemap } from "@/lib/data";
import type { Basemap, Station } from "@/lib/geo";

export interface BasemapLayers {
  basemap: Basemap;
  stations: Station[];
}

let loading: Promise<BasemapLayers> | null = null;

/** Toronto's drawn layers, loaded once per visit. null until they arrive. */
export function useBasemap(): BasemapLayers | null {
  const [layers, setLayers] = useState<BasemapLayers | null>(null);
  useEffect(() => {
    let current = true;
    loading ??= loadBasemap();
    void loading.then((loaded) => {
      if (current) setLayers(loaded);
    });
    return () => {
      current = false;
    };
  }, []);
  return layers;
}
