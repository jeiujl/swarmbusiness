"use client";

import { Moon, Sun } from "lucide-react";
import Link from "next/link";
import { IconButton } from "@/components/ui";
import { useUiStore } from "@/lib/state";
import { BrandMark } from "./brand-mark";
import { DatasetBadge } from "./dataset-badge";
import { MainNav } from "./main-nav";

/**
 * Bar at the top of every screen. Below 768 px the dataset notice moves to its own line, because it
 * has to stay readable in full. `--header` in globals.css holds the total height.
 */
export function AppHeader() {
  const night = useUiStore((state) => state.theme === "night");
  const toggleTheme = useUiStore((state) => state.toggleTheme);
  return (
    <header className="relative z-20 h-(--header) shrink-0 border-b border-rule-strong bg-paper print:hidden">
      <div className="flex h-13 items-center gap-1.5 pr-1.5 pl-3 max-xs:gap-0.5 max-xs:pr-1 max-xs:pl-2 md:gap-6 md:pr-3 md:pl-4">
        <Link
          href="/"
          className="flex h-full items-center gap-2 font-serif text-title font-semibold tracking-tight"
        >
          <BrandMark className="shrink-0" />
          CityGap
        </Link>
        <MainNav />
        <div className="ml-auto flex min-w-0 items-center gap-2">
          <DatasetBadge className="max-md:hidden" />
          <IconButton
            label={night ? "Switch to day map" : "Switch to night map"}
            onClick={toggleTheme}
          >
            {night ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
          </IconButton>
        </div>
      </div>
      <DatasetBadge className="flex h-6 w-full rounded-none border-x-0 border-b-0 border-rule px-3 md:hidden" />
    </header>
  );
}
