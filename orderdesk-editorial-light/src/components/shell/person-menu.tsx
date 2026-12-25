"use client";

import { ChevronsUpDown, Keyboard, Presentation, RotateCcw } from "lucide-react";
import { Menu, toast } from "@/components/ui";
import { BRANCH_BY_ID, PEOPLE } from "@/data/company";
import { runCommand } from "@/lib/commands";
import { useDesk, useMe } from "@/lib/store";
import type { Person } from "@/lib/types";
import { openOverlay } from "./overlay";
import { PersonMark } from "./person-mark";

export const roleLine = ({ title, branch }: Person) => `${title}, ${BRANCH_BY_ID[branch].city}`;

export function signInAs(person: Person) {
  const { personId, setPerson } = useDesk.getState();
  if (personId === person.id) return;
  setPerson(person.id);
  toast({
    title: `Signed in as ${person.name}`,
    body:
      person.role === "manager"
        ? "Managers can approve prices under the floor and change the margin rules."
        : "Reps build orders and ask a manager for prices under the floor.",
    action: { label: "Switch back", run: () => setPerson(personId) },
  });
}

/** Who is signed in, and the few things that belong to no screen. */
export function PersonMenu() {
  const me = useMe();
  return (
    <Menu
      label="Signed in as"
      align="start"
      variant="quiet"
      className="h-auto w-full justify-start px-2 py-2 text-left touch:h-auto"
      items={[
        ...PEOPLE.map((person) => ({
          label: person.name,
          hint: roleLine(person),
          checked: person.id === me.id,
          onSelect: () => signInAs(person),
        })),
        {
          label: "Keyboard shortcuts",
          icon: <Keyboard className="size-4" />,
          keys: "?",
          divided: true,
          onSelect: () => openOverlay("shortcuts"),
        },
        {
          label: "Pitch mode",
          icon: <Presentation className="size-4" />,
          keys: "shift+p",
          onSelect: () => runCommand("pitch.toggle"),
        },
        {
          label: "Reset the demo",
          icon: <RotateCcw className="size-4" />,
          divided: true,
          onSelect: () => openOverlay("reset"),
        },
      ]}
    >
      <PersonMark name={me.name} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body font-medium text-ink">{me.name}</span>
        <span className="block truncate text-small font-normal text-ink-3">{me.title}</span>
      </span>
      <ChevronsUpDown aria-hidden="true" className="size-4 shrink-0 text-ink-3" />
    </Menu>
  );
}
