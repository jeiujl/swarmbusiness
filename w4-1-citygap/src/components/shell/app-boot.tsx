"use client";

import { useEffect } from "react";
import { useDataStore, useUiStore } from "@/lib/state";

/** Starts the app in the browser: restores saved choices, loads the dataset, keeps the theme in sync. */
export function AppBoot() {
  useEffect(() => {
    void useUiStore.persist.rehydrate();
    void useDataStore.getState().init();
    return useUiStore.subscribe((state) => {
      document.documentElement.dataset.theme = state.theme;
    });
  }, []);
  return null;
}
