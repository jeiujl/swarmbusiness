"use client";

import { useState } from "react";
import { Dialog, DialogContent, Kbd } from "@/components/ui";
import { activeHotkeys, type HotkeyHelp } from "@/lib/hotkeys";
import { useUi } from "@/lib/store";
import { cn } from "@/lib/utils";
import { GLOBAL_GROUPS } from "./global-hotkeys";

/** The page you are on first: those are the keys you came to look up. */
function pageFirst(groups: HotkeyHelp[]): HotkeyHelp[] {
  const rank = ({ group }: HotkeyHelp) => GLOBAL_GROUPS.indexOf(group);
  return groups.toSorted((a, b) => rank(a) - rank(b));
}

function Group({ group, items }: HotkeyHelp) {
  return (
    <section className="mb-5 break-inside-avoid last:mb-0">
      <h3 className="mb-1 text-sm font-semibold">{group}</h3>
      <dl>
        {items.map(({ keys, label }) => (
          <div key={keys} className="flex min-h-7.5 items-center justify-between gap-4 text-sm">
            <dt className="text-ink-2">{label}</dt>
            <dd>
              <Kbd keys={keys} className="pointer-coarse:inline-flex" />
              <span className="sr-only">{keys}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Reads the registry as it opens, so it lists exactly what works on this page. */
function Shortcuts() {
  const [groups] = useState(() => pageFirst(activeHotkeys()));
  const pageHasKeys = groups.length > GLOBAL_GROUPS.length;
  return (
    <DialogContent
      title="Keyboard shortcuts"
      className={
        pageHasKeys ? "md:w-[min(62rem,calc(100vw-2rem))]" : "md:w-[min(42rem,calc(100vw-2rem))]"
      }
    >
      <div className={cn("gap-x-10 sm:columns-2", pageHasKeys && "lg:columns-3")}>
        {groups.map((group) => (
          <Group key={group.group} {...group} />
        ))}
      </div>
    </DialogContent>
  );
}

export function ShortcutsDialog() {
  const open = useUi((state) => state.shortcutsOpen);
  const setOpen = useUi((state) => state.setShortcutsOpen);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {open && <Shortcuts />}
    </Dialog>
  );
}
