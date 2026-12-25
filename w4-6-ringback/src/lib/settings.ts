import type { ShopSettings } from "./types";

/**
 * Turns whatever was in storage into settings the app can trust. Anything missing or malformed
 * falls back to the shop's defaults.
 */
export function sanitizeSettings(value: unknown, defaults: ShopSettings): ShopSettings {
  return value && typeof value === "object" ? { ...defaults, ...value } : defaults;
}
