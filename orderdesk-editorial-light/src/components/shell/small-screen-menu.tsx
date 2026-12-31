"use client";

import { Menu as MenuIcon, Search, X } from "lucide-react";
import Link from "next/link";
import { IconButton, useBackdrop, useModal } from "@/components/ui";
import { LogoMark } from "./logo";
import { closeOverlay, openOverlay, useOverlay } from "./overlay";
import { Rail } from "./rail";

/** Stands in for the rail when there is no room for it. */
export function TopBar() {
  return (
    <header className="flex h-14 shrink-0 items-center gap-1 border-b border-line bg-desk px-2 lg:hidden print:hidden">
      <IconButton
        label="Menu"
        icon={<MenuIcon className="size-5" />}
        aria-haspopup="dialog"
        onClick={() => openOverlay("menu")}
      />
      <Link href="/" className="flex h-10 items-center gap-2 rounded-control px-1">
        <LogoMark className="size-6" />
        <span className="font-semibold tracking-[-0.01em]">OrderDesk Pro</span>
      </Link>
      <IconButton
        label="Search or run a command"
        icon={<Search className="size-5" />}
        aria-haspopup="dialog"
        onClick={() => openOverlay("palette")}
        className="ml-auto"
      />
    </header>
  );
}

/** The rail as a sheet from the left edge. */
export function SmallScreenMenu() {
  const open = useOverlay((s) => s.open === "menu");
  const dialog = useModal(open);
  const backdrop = useBackdrop(closeOverlay);
  return (
    <dialog
      ref={dialog}
      aria-label="Menu"
      onClose={() => {
        if (useOverlay.getState().open === "menu") closeOverlay();
      }}
      {...backdrop}
      className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-72 max-w-[calc(100vw-3rem)] bg-desk text-ink shadow-pop backdrop:bg-ink/20 open:flex"
    >
      {open ? (
        <>
          <Rail onLeave={closeOverlay} />
          <IconButton
            label="Close menu"
            icon={<X className="size-5" />}
            onClick={closeOverlay}
            className="absolute top-4 right-2"
          />
        </>
      ) : null}
    </dialog>
  );
}
