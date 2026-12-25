"use client";

import Link from "next/link";
import { useState } from "react";
import { IconButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { DraftOnlyBadge } from "@/components/ui/draft-label";
import { CreatorSwitcher } from "./creator-switcher";
import { ExportButton } from "./export-button";
import { NavList } from "./nav-list";

export function Brand({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`inline-flex items-center font-display text-xl font-[480] tracking-tight ${className}`}>
      CreatorOS 13
    </Link>
  );
}

/**
 * Always in view. On a phone it is two rows, so the draft-only promise can be
 * read in full; from `lg` the side nav takes over the name and the menu, and the
 * right edge stops where the page's does.
 */
export function TopBar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="sticky top-0 z-20 grid grid-cols-[1fr_auto] items-center gap-x-5 border-b border-rule bg-paper px-4 pt-1 pb-2 sm:px-6 md:grid-cols-[auto_1fr_auto] md:py-1.5 lg:grid-cols-[1fr_auto] lg:py-3 lg:pr-[max(2.5rem,calc(100%-73.5rem))] lg:pl-10">
      <Brand className="min-h-11 lg:hidden" />
      <DraftOnlyBadge className="order-last col-span-full md:order-none md:col-span-1 md:justify-self-start" />
      <div className="flex items-center gap-2">
        {/* Search and the practice toggle go here, in front of the export. */}
        <ExportButton className="max-lg:hidden" />
        <IconButton
          icon="menu"
          label="Menu"
          look="plain"
          aria-haspopup="dialog"
          className="-mr-2 size-11 lg:hidden"
          onClick={() => setMenuOpen(true)}
        />
      </div>
      <Dialog side="right" title="Menu" open={menuOpen} onClose={closeMenu}>
        <CreatorSwitcher onSwitch={closeMenu} />
        <div className="mt-4 -mb-1">
          <NavList onNavigate={closeMenu} />
        </div>
        <ExportButton size="md" className="mt-6 w-full" />
      </Dialog>
    </header>
  );
}
