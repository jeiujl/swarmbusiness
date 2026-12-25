"use client";

import { useEffect } from "react";
import { toast } from "@/components/ui";
import type { CityModel } from "@/lib/engine";
import { useUiStore } from "@/lib/state";
import { readSelection, writeSelection, type LinkedSelection } from "./selection-link";

function current(): LinkedSelection {
  const { neighborhoodId, vacancyId, activeUse } = useUiStore.getState();
  return { neighborhoodId, vacancyId, activeUse };
}

/**
 * Keeps ?n=, ?v= and ?use= in step with what is selected. A link opens what it names, and without
 * one the last selection is restored.
 */
export function useSelectionInUrl(model: CityModel | null) {
  useEffect(() => {
    const linked = readSelection(window.location.search);
    const saved = current();
    if (linked) {
      const moved =
        linked.vacancyId !== saved.vacancyId ||
        (!linked.vacancyId && linked.neighborhoodId !== saved.neighborhoodId);
      useUiStore.setState({ ...linked, ...(moved ? { view: null, panelOpen: true } : undefined) });
    }
    function mirror() {
      const { pathname, search, hash } = window.location;
      const next = writeSelection(search, current());
      if (next !== search) window.history.replaceState(null, "", pathname + next + hash);
    }
    mirror();
    return useUiStore.subscribe(mirror);
  }, []);

  const neighborhoodId = useUiStore((state) => state.neighborhoodId);
  const vacancyId = useUiStore((state) => state.vacancyId);
  useEffect(() => {
    if (!model) return;
    const vacancy = vacancyId ? model.vacancyById.get(vacancyId) : undefined;
    if (vacancy) {
      /* A link names only the storefront. Its neighborhood is where Escape leads back to. */
      if (vacancy.neighborhoodId !== neighborhoodId) {
        useUiStore.setState({ neighborhoodId: vacancy.neighborhoodId });
      }
      return;
    }
    const unknown = vacancyId
      ? "storefront"
      : neighborhoodId && !model.neighborhoodById.has(neighborhoodId) && "neighborhood";
    if (!unknown) return;
    useUiStore.getState().clearSelection();
    toast(`This dataset has no such ${unknown}. Search for another one.`, { tone: "error" });
  }, [model, neighborhoodId, vacancyId]);
}
