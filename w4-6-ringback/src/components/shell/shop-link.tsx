"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { setActiveShop } from "@/store";
import type { ShopId } from "@/lib/types";

const PARAM = "shop";

/**
 * Opens a shared link on the right trade: `?shop=summit` works on every screen. It is read once, so
 * switching by hand afterwards sticks. Needs a Suspense boundary, or every page stops being static.
 */
export function ShopFromLink() {
  const requested = useSearchParams().get(PARAM);
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    done.current = true;
    if (requested) setActiveShop(requested);
  }, [requested]);

  return null;
}

/** Switches shop. An address that names a shop is updated too, so a reload does not switch back. */
export function switchShop(shopId: ShopId): void {
  setActiveShop(shopId);
  const url = new URL(window.location.href);
  if (!url.searchParams.has(PARAM)) return;
  url.searchParams.set(PARAM, shopId);
  window.history.replaceState(null, "", url);
}

/** The address of the screen you are on, set to open on this shop. */
export function shopLink(shopId: ShopId): string {
  const url = new URL(window.location.pathname, window.location.origin);
  url.searchParams.set(PARAM, shopId);
  return url.href;
}
