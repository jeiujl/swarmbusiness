import { isVerticalId } from "@/lib/data";
import { ROUTES } from "@/lib/routes";
import type { Prospect, VerticalId } from "@/lib/types";

/** Longer than any real business name, short enough not to break a text message. */
export const MAX_VALUE_LENGTH = 60;

/** Who a link is for. A link may name any part of it. */
export interface DemoLink {
  verticalId?: VerticalId;
  business?: string;
  contact?: string;
  city?: string;
}

const PARAMS = { verticalId: "v", business: "business", contact: "contact", city: "city" } as const;

/** Control characters, and invisible ones that hide text or turn it back to front. */
const UNPRINTABLE = /[\p{Cc}\u061C\u200B\u200E\u200F\u2028-\u202E\u2060\u2066-\u2069\uFEFF]/gu;

/**
 * One line of plain text. Braces go too: they mark the blanks in our own copy,
 * and no business has them in its name.
 */
export function cleanValue(raw: string): string {
  const line = raw
    .slice(0, 1000)
    .replace(UNPRINTABLE, " ")
    .replace(/[{}]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return Array.from(line).slice(0, MAX_VALUE_LENGTH).join("").trimEnd();
}

/** Reads who a link is for, or null when it says nothing we understand. */
export function readDemoLink(search: string): DemoLink | null {
  const params = new URLSearchParams(search);
  const industry = params.get(PARAMS.verticalId)?.trim().toLowerCase();
  const text = (key: "business" | "contact" | "city") =>
    cleanValue(params.get(PARAMS[key]) ?? "") || undefined;
  const link: DemoLink = {
    verticalId: isVerticalId(industry) ? industry : undefined,
    business: text("business"),
    contact: text("contact"),
    city: text("city"),
  };
  return Object.values(link).some(Boolean) ? link : null;
}

/** The same address without our parameters, or null when it has none. Anyone else's stay. */
export function withoutDemoParams(href: string): string | null {
  const url = new URL(href);
  const ours = Object.values(PARAMS).filter((name) => url.searchParams.has(name));
  if (ours.length === 0) return null;
  for (const name of ours) url.searchParams.delete(name);
  return `${url.pathname}${url.search}${url.hash}`;
}

/**
 * The link a caller texts to the owner: the simulator with the owner's name on
 * it, and nothing that gives away a script.
 */
export function demoLinkFor(
  origin: string,
  verticalId: VerticalId,
  prospect: Pick<Prospect, "business" | "contact" | "city">,
): string {
  const url = new URL(ROUTES.simulator, origin);
  url.searchParams.set(PARAMS.verticalId, verticalId);
  for (const key of ["business", "contact", "city"] as const) {
    const value = cleanValue(prospect[key]);
    if (value) url.searchParams.set(PARAMS[key], value);
  }
  return url.toString();
}
