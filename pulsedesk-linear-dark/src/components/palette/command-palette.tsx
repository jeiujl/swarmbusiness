"use client";

import { Command as Cmdk } from "cmdk";
import { ChevronLeft, Search } from "lucide-react";
import { Dialog as Radix } from "radix-ui";
import { type KeyboardEvent, useState } from "react";
import { Dialog, IconButton, Kbd } from "@/components/ui";
import { DialogOverlay } from "@/components/ui/dialog";
import { useReturnFocus } from "@/components/ui/return-focus";
import { useUi } from "@/lib/store";
import type { PageId } from "./commands";
import { PAGES, RootPage } from "./pages";
import { useRememberContact } from "./recent";

function Footer({ nested }: { nested: boolean }) {
  return (
    <div
      aria-hidden
      className="flex h-9 shrink-0 items-center gap-4 border-t px-3.5 text-xs text-ink-3 max-md:hidden"
    >
      <span className="flex items-center gap-1.5">
        <Kbd keys="arrowup" className="-mr-1" />
        <Kbd keys="arrowdown" />
        to move
      </span>
      <span className="flex items-center gap-1.5">
        <Kbd keys="enter" />
        to choose
      </span>
      <span className="ml-auto flex items-center gap-1.5">
        <Kbd keys={nested ? "backspace" : "esc"} />
        {nested ? "to go back" : "to close"}
      </span>
    </div>
  );
}

function Panel({ close }: { close: () => void }) {
  const [page, setPage] = useState<PageId | null>(null);
  const [query, setQuery] = useState("");
  const onCloseAutoFocus = useReturnFocus();
  const nested = page ? PAGES[page] : null;
  const View = nested?.View ?? RootPage;

  const goTo = (next: PageId | null) => {
    setPage(next);
    setQuery("");
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Backspace" && nested && !query) {
      event.preventDefault();
      goTo(null);
    }
  };

  return (
    <Radix.Content
      data-testid="command-palette"
      aria-describedby={undefined}
      onCloseAutoFocus={onCloseAutoFocus}
      onEscapeKeyDown={(event) => {
        if (!nested) return;
        event.preventDefault();
        goTo(null);
      }}
      className="fixed inset-0 z-50 bg-raised outline-hidden md:inset-x-auto md:top-[14vh] md:bottom-auto md:left-1/2 md:w-[min(42rem,calc(100vw-2rem))] md:-translate-x-1/2 md:overflow-hidden md:rounded-xl md:shadow-pop"
    >
      <Radix.Title className="sr-only">{nested?.title ?? "Search and commands"}</Radix.Title>
      {/* A new list per page, so each one opens with its first row chosen. */}
      <Cmdk
        key={page}
        label={nested?.title ?? "Search and commands"}
        shouldFilter={false}
        vimBindings={false}
        loop
        onKeyDown={onKeyDown}
        className="flex h-full flex-col outline-hidden"
      >
        <div className="flex h-13 shrink-0 items-center gap-2.5 border-b px-3.5 max-md:h-14 max-md:pr-2 max-md:pl-3">
          {nested ? (
            <IconButton
              icon={ChevronLeft}
              label="Back"
              size="sm"
              className="-ml-1.5"
              onClick={() => goTo(null)}
            />
          ) : (
            <Search aria-hidden className="size-4 shrink-0 text-ink-3" strokeWidth={1.75} />
          )}
          <Cmdk.Input
            autoFocus
            value={query}
            onValueChange={setQuery}
            readOnly={nested?.readOnly}
            placeholder={nested?.placeholder ?? "Find a contact or command"}
            className="h-full min-w-0 flex-1 bg-transparent text-lg text-ink outline-hidden placeholder:text-ink-3 focus-visible:outline-hidden md:text-base"
          />
          <Radix.Close className="flex h-10 shrink-0 items-center px-2 text-base text-ink-2 active:text-ink md:hidden">
            Cancel
          </Radix.Close>
        </div>
        <Cmdk.List className="min-h-0 flex-1 scroll-py-1.5 overflow-y-auto overscroll-contain py-1.5 max-md:pb-[45dvh] md:h-[min(26rem,54vh)] md:flex-none">
          <View query={query} close={close} goTo={goTo} clear={() => setQuery("")} />
        </Cmdk.List>
        <Footer nested={nested !== null} />
      </Cmdk>
    </Radix.Content>
  );
}

/** Cmd+K: every page, command and contact, a few letters away. */
export function CommandPalette() {
  const open = useUi((state) => state.paletteOpen);
  const setOpen = useUi((state) => state.setPaletteOpen);
  useRememberContact();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Radix.Portal>
        <DialogOverlay />
        <Panel close={() => setOpen(false)} />
      </Radix.Portal>
    </Dialog>
  );
}
