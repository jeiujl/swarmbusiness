"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { AnchorHTMLAttributes } from "react";
import { anchors } from "@/config/site";

interface SectionLinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> {
  /** A section of the home page. */
  to: keyof typeof anchors;
}

/**
 * Link to a section of the home page. On the home page it scrolls; from any other page it
 * goes there without a reload, so the visitor's statement is kept.
 */
export function SectionLink({ to, ...rest }: SectionLinkProps) {
  const hash = `#${anchors[to]}`;
  return usePathname() === "/" ? <a href={hash} {...rest} /> : <Link href={`/${hash}`} {...rest} />;
}
