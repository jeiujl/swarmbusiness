"use client";

import { useMemo } from "react";
import { closeOverlay, useOverlay } from "@/components/shell/overlay";
import { GLOBAL_GROUPS, EVERYWHERE, GO_TO } from "@/components/shell/use-global-commands";
import { Dialog, Kbd } from "@/components/ui";
import { useCommandList, type Command } from "@/lib/commands";

/** Every shortcut that works right now, this screen's own first. Built from the registry, so it is never out of date. */
export function ShortcutSheet() {
  const open = useOverlay((s) => s.open === "shortcuts");
  return (
    <Dialog
      open={open}
      onClose={closeOverlay}
      width="md"
      title="Keyboard shortcuts"
      description="Keys on their own work whenever you are not typing in a field."
    >
      <Sheet />
    </Dialog>
  );
}

function Sheet() {
  const all = useCommandList();
  const groups = useMemo(() => {
    const byGroup = new Map<string, Command[]>();
    for (const command of all) {
      if (!command.keys) continue;
      const group = byGroup.get(command.group) ?? [];
      // A screen can take a key over from the shell. Only the one that would run is listed.
      byGroup.set(command.group, [...group.filter((c) => c.keys !== command.keys), command]);
    }
    const here = [...byGroup.keys()].filter((name) => !GLOBAL_GROUPS.includes(name));
    return [...here, EVERYWHERE, GO_TO].flatMap((name) => {
      const commands = byGroup.get(name);
      return commands ? [{ name, commands }] : [];
    });
  }, [all]);

  // There is nothing to fill in or press here. The keyboard starts on the list, so the arrow keys scroll it.
  return (
    <div data-autofocus tabIndex={-1} className="scroll-mt-5 gap-x-10 outline-none sm:columns-2">
      {groups.map(({ name, commands }) => (
        <section key={name} className="mb-6 break-inside-avoid-column">
          <h3 className="mb-1 font-semibold">{name}</h3>
          <dl className="divide-y divide-line">
            {commands.map((command) => (
              <div key={command.id} className="flex min-h-9 items-center justify-between gap-4 py-1.5">
                <dt className="text-ink-2">{command.label}</dt>
                <dd className="flex shrink-0 items-center gap-2 text-small text-ink-3">
                  {[command.keys!, ...(command.also ?? [])].map((keys, i) => (
                    <span key={keys} className="flex items-center gap-2">
                      {i > 0 ? "or" : null}
                      <Kbd keys={keys} />
                    </span>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
