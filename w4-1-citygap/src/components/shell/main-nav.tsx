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
    <nav aria-label="Main" className="flex h-full items-stretch gap-1">
      {NAV.map(({ href, label }) => {
        const active = href === "/" ? pathname === "/" : pathname?.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center border-b-2 border-transparent px-2.5 text-body text-ink-2 hover:text-ink",
              active && "border-ink font-medium text-ink",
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
