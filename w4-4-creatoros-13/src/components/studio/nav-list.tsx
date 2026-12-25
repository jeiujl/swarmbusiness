"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId } from "react";
import { NAV, navItemFor, type NavItem } from "@/lib/nav";

/** Every page in the studio, for the side nav and the phone menu alike. */
export function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const toolsLabel = useId();
  const pathname = usePathname();
  const current = navItemFor(pathname);

  const items = (group: NavItem["group"]) =>
    NAV.filter((item) => item.group === group).map((item) => {
      const isCurrent = item === current;
      return (
        <li key={item.href}>
          <Link
            href={item.href}
            onClick={onNavigate}
            aria-current={isCurrent ? (pathname === item.href ? "page" : "true") : undefined}
            className={`flex min-h-9 items-center gap-3 rounded-md px-3 py-1.5 transition-colors pointer-coarse:min-h-11 ${isCurrent ? "bg-wash font-medium text-ink-deep" : "hover:bg-well"}`}
          >
            {item.step && (
              <span aria-hidden className={`figures w-3 text-xs ${isCurrent ? "" : "text-graphite"}`}>
                {item.step}
              </span>
            )}
            {item.label}
          </Link>
        </li>
      );
    });

  return (
    <nav aria-label="Studio">
      <ol className="space-y-0.5">{items("flow")}</ol>
      <p id={toolsLabel} className="mt-6 px-3 pb-1 text-sm text-graphite">
        More tools
      </p>
      <ul aria-labelledby={toolsLabel} className="space-y-0.5">
        {items("tools")}
      </ul>
      <ul className="mt-4 border-t border-rule pt-4">{items("library")}</ul>
    </nav>
  );
}
