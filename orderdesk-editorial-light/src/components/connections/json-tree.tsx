"use client";

import clsx from "clsx";
import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { plural } from "@/lib/format";

/**
 * JSON that can be folded. What fits on one line stands on one line, what is
 * folded shows how it begins, and nothing is built before it is opened.
 */

type Box = Record<string, unknown> | unknown[];

const isBox = (value: unknown): value is Box => typeof value === "object" && value !== null;

const entriesOf = (box: Box): [name: string | null, value: unknown][] =>
  Array.isArray(box) ? box.map((value) => [null, value]) : Object.entries(box);

const wrapped = (box: Box, inside: string) => (Array.isArray(box) ? `[${inside}]` : inside ? `{ ${inside} }` : "{}");

/** Longest box that is written on one line. */
const ONE_LINE = 64;

function onOneLine(box: Box): string | null {
  const parts: string[] = [];
  let length = 0;
  for (const [name, value] of entriesOf(box)) {
    if (isBox(value) && entriesOf(value).length > 0) return null;
    const part = `${name === null ? "" : `${name}: `}${JSON.stringify(value)}`;
    length += part.length + 2;
    if (length > ONE_LINE) return null;
    parts.push(part);
  }
  return wrapped(box, parts.join(", "));
}

/** The simple values it starts with, to tell one row from the next. */
function beginning(box: Box): string {
  const parts: string[] = [];
  let length = 0;
  for (const [name, value] of entriesOf(box)) {
    if (isBox(value)) continue;
    const text = JSON.stringify(value);
    const part = `${name === null ? "" : `${name}: `}${text.length > 30 ? `${text.slice(0, 28)}…"` : text}`;
    length += part.length + 2;
    if (length > ONE_LINE) break;
    parts.push(part);
  }
  return parts.join(", ");
}

/** Boxes with more in them than this start folded. */
const MANY = 14;

const startsOpen = (box: Box, depth: number) => depth === 0 || (depth === 1 && entriesOf(box).length <= MANY);

/** Whether anything in it starts folded, so that unfolding it all would show more. */
export const hidesSomething = (value: unknown, depth = 0): boolean =>
  isBox(value) &&
  onOneLine(value) === null &&
  (!startsOpen(value, depth) || entriesOf(value).some(([, inner]) => hidesSomething(inner, depth + 1)));

const Name = ({ name }: { name: string | null }) =>
  name === null ? null : <span className="text-ink-2">{name}: </span>;

function Node({ name, value, depth, unfolded }: { name: string | null; value: unknown; depth: number; unfolded: boolean }) {
  const short = isBox(value) ? onOneLine(value) : JSON.stringify(value);
  return short === null ? (
    <Folding name={name} box={value as Box} depth={depth} unfolded={unfolded} />
  ) : (
    <div className="pl-4">
      <Name name={name} />
      <span className="break-words whitespace-pre-wrap">{short}</span>
    </div>
  );
}

function Folding({ name, box, depth, unfolded }: { name: string | null; box: Box; depth: number; unfolded: boolean }) {
  const entries = entriesOf(box);
  const [open, setOpen] = useState(unfolded || startsOpen(box, depth));
  const [opens, closes] = Array.isArray(box) ? "[]" : "{}";
  const size = Array.isArray(box) ? String(box.length) : plural(entries.length, "field");
  return (
    <details open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="flex list-none rounded-tag hover:bg-well touch:min-h-10 touch:items-center [&::-webkit-details-marker]:hidden">
        <ChevronRight
          aria-hidden="true"
          className={clsx("mt-1 mr-0.5 size-3.5 shrink-0 text-ink-3 transition-transform touch:mt-0", open && "rotate-90")}
        />
        <span className="min-w-0 break-words">
          <Name name={name} />
          {opens}
          {open ? null : (
            <>
              <span className="text-ink-3"> {beginning(box) || size} </span>
              {closes}
              {Array.isArray(box) ? <span className="text-ink-3"> {size}</span> : null}
            </>
          )}
        </span>
      </summary>
      {open ? (
        <>
          <div className="ml-2 border-l border-line pl-1.5">
            {entries.map(([inner, value], i) => (
              <Node key={inner ?? i} name={inner} value={value} depth={depth + 1} unfolded={unfolded} />
            ))}
          </div>
          <div className="pl-4">{closes}</div>
        </>
      ) : null}
    </details>
  );
}

export function JsonTree({ value, unfolded }: { value: unknown; unfolded: boolean }) {
  return (
    <div className="font-mono text-small leading-5.5">
      <Node name={null} value={value} depth={0} unfolded={unfolded} />
    </div>
  );
}
