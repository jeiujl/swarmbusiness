import type { Metadata } from "next";
import { NAV } from "@/lib/nav";

/** Title and description for a studio page, taken from the nav so they never disagree. */
export function pageMetadata(href: string): Metadata {
  const item = NAV.find((entry) => entry.href === href);
  return { title: item?.label, description: item?.summary };
}
