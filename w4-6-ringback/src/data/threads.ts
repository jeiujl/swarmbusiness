import type { ResolvedCall, Shop, ShopSettings, ThreadMessage } from "@/lib/types";

/** Rebuilds the text conversation behind a seeded call. Empty when no text went out. */
export function buildSeedThread(
  call: ResolvedCall,
  shop: Shop,
  settings: ShopSettings,
): ThreadMessage[] {
  void shop;
  void settings;
  return call.thread ?? [];
}
