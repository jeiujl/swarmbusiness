"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { cn } from "@/components/ui";

const NAV = [
  { href: "/", label: "Map" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/data", label: "Data" },
] as const;

function NavLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="Main" className="flex h-full items-stretch md:gap-1">
      {NAV.map(({ href, label }) => {
        const active = href === "/" ? pathname === "/" : pathname?.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex min-w-11 items-center justify-center px-2 text-body text-ink-2 transition-colors duration-100 hover:text-ink max-xs:min-w-0 max-xs:px-1 md:px-2.5",
              "after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 md:after:inset-x-2.5",
              active && "font-medium text-ink after:bg-ink forced-colors:after:bg-[Highlight]",
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

function CurrentNav() {
  return <NavLinks pathname={usePathname()} />;
}

/** The current path is unknown while a dynamic page prerenders, so links show without a highlight first. */
export function MainNav() {
  return (
    <Suspense fallback={<NavLinks pathname={null} />}>
      <CurrentNav />
    </Suspense>
  );
}
