"use client";

import { Moon, Sun } from "lucide-react";
import Link from "next/link";
import { IconButton } from "@/components/ui";
import { useUiStore } from "@/lib/state";
import { DatasetBadge } from "./dataset-badge";
import { MainNav } from "./main-nav";

export function AppHeader() {
  const night = useUiStore((state) => state.theme === "night");
  const toggleTheme = useUiStore((state) => state.toggleTheme);
  return (
    <header className="flex h-13 shrink-0 items-center gap-5 border-b bg-paper px-4 print:hidden">
      <Link href="/" className="font-serif text-title font-semibold tracking-tight">
        CityGap
      </Link>
      <MainNav />
      <div className="ml-auto flex min-w-0 items-center gap-2">
        <DatasetBadge />
        <IconButton
          label={night ? "Switch to day map" : "Switch to night map"}
          onClick={toggleTheme}
        >
          {night ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
        </IconButton>
      </div>
    </header>
  );
}
