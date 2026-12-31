"use client";

import clsx from "clsx";
import { Ban, Undo2 } from "lucide-react";
import { FLOATING_BAR } from "@/components/shell/floating-bar";
import { signInAs } from "@/components/shell/person-menu";
import { Button, IconButton, KeyHint } from "@/components/ui";
import { PEOPLE } from "@/data/company";
import { placeOf, type FloorKey } from "@/lib/floors";
import { plural } from "@/lib/format";
import { useMe } from "@/lib/store";
import { forgetFloorDraft, undoFloor, useFloorDraft } from "./draft";
import { placeName } from "./effect";
import { focusFloor, PROBLEM_ID } from "./floor-table";

const MANAGER = PEOPLE.find((person) => person.role === "manager")!;

/** What is not saved yet, and what to do with it. Floats over the end of the table. */
export function SaveBar({
  changed,
  problems,
  onSave,
  onLook,
}: {
  changed: number;
  problems: { key: FloorKey; problem: string }[];
  onSave: () => void;
  /** Where there is no room beside the table for what the changes do. */
  onLook: () => void;
}) {
  const manager = useMe().role === "manager";
  const canUndo = useFloorDraft((s) => s.past.length > 0);
  const [first] = problems;

  return (
    <div data-floating-bar className={clsx(FLOATING_BAR, "z-2 max-sm:bottom-3")}>
      <div
        role="group"
        aria-label="Changed floors"
        className="pointer-events-auto flex max-w-full animate-pop flex-wrap items-center gap-x-2 gap-y-1.5 rounded-panel bg-paper py-1.5 pr-1.5 pl-4 shadow-pop max-sm:w-full max-sm:pl-3.5 sm:flex-nowrap sm:[&_button]:shrink-0"
      >
        <p role="status" className="mr-3 min-w-0 max-sm:mr-auto max-sm:py-1">
          {first ? (
            <span id={PROBLEM_ID} className="flex items-start gap-1.5">
              <Ban aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-stop" />
              <span className="max-w-[52ch]">
                <span className="font-medium">{placeName(placeOf(first.key))}.</span> {first.problem}
              </span>
            </span>
          ) : (
            <>
              <span className="font-medium">
                {plural(changed, "floor")} changed{manager ? "" : ". "}
              </span>
              {manager ? null : (
                <span className="text-ink-2 max-sm:block max-sm:text-small">
                  Only a manager can save {changed === 1 ? "it" : "them"}
                </span>
              )}
            </>
          )}
        </p>
        {first ? null : (
          <Button size="sm" onClick={onLook} className="@min-[60rem]/page:hidden">
            See the effect
          </Button>
        )}
        <span aria-hidden="true" className="basis-full sm:hidden" />
        {canUndo ? <IconButton label="Undo" keys="mod+z" icon={<Undo2 className="size-4" />} onClick={undoFloor} /> : null}
        <Button variant="quiet" size="sm" onClick={forgetFloorDraft} className="max-sm:mr-auto">
          Discard
        </Button>
        {first ? (
          <Button
            size="sm"
            onClick={() => {
              const { category, tier } = placeOf(first.key);
              focusFloor(category, tier);
            }}
          >
            Go to it
          </Button>
        ) : manager ? (
          <Button variant="primary" size="sm" onClick={onSave}>
            Save {changed === 1 ? "floor" : "floors"}
            <KeyHint keys="mod+enter" onInk />
          </Button>
        ) : (
          <Button variant="primary" size="sm" onClick={() => signInAs(MANAGER)}>
            Switch to {MANAGER.name}
          </Button>
        )}
      </div>
    </div>
  );
}
