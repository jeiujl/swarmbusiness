"use client";

import { create } from "zustand";

/** The things that open over any screen. One at a time. */
export type Overlay = "palette" | "shortcuts" | "reset" | "menu";

export const useOverlay = create<{ open: Overlay | null }>(() => ({ open: null }));

export const openOverlay = (open: Overlay) => useOverlay.setState({ open });
export const closeOverlay = () => useOverlay.setState({ open: null });
export const toggleOverlay = (name: Overlay) =>
  useOverlay.setState(({ open }) => ({ open: open === name ? null : name }));
