"use client";

import {
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { placeNotes, readMarks, type CopyMark, type MarginNote, type MarkedPiece, type MarkKind } from "./marks";
import { bringIntoView } from "./motion";

export type { CopyMark, MarkKind } from "./marks";

const STROKES: Record<MarkKind, string> = {
  underline: "pencil",
  strike: "pencil-strike",
  quiet: "pencil-quiet",
};

/** How many notes a phone shows before the "Show the other" button. One or two more aren't worth a button. */
const SHORT_LIST = 6;
const NOT_WORTH_FOLDING = 2;
/** Notes may hang this far below the words before they move up, and this far before they shrink to one line. */
const OVERHANG = { easy: 120, dense: 280 };

/**
 * Someone's words with pencil marks on them, and the reason for every mark in
 * the margin. Pointing at either one lights up the other.
 *
 *   <MarkedCopy
 *     label="Your bio"
 *     text={bio}
 *     marks={[{ start: 35, end: 56, kind: "strike", note: "Could be anyone's bio." }]}
 *   />
 *
 * Offsets count the way JavaScript strings do, which is what the engine gives.
 */
export function MarkedCopy({
  text,
  marks,
  label,
  size = "lg",
  draw = false,
  bare = false,
}: {
  text: string;
  marks: readonly CopyMark[];
  /** What the text is: "Your bio". Read out, not shown. */
  label: string;
  /** `lg` is the size of the creator's words everywhere. Use `base` for text nobody says out loud. */
  size?: "lg" | "base";
  /** Draws the marks one after another. Keep it for the moment a voice is locked. */
  draw?: boolean;
  /** Leaves out the sheet, for text that already sits on one. */
  bare?: boolean;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const { notes, pieces } = useMemo(() => readMarks(text, marks), [text, marks]);

  // Note numbers, as a string like "3 5" because words can carry two marks.
  const [hovered, setHovered] = useState("");
  const [held, setHeld] = useState("");
  // Marks and notes are one Tab stop each. Arrow keys move this along.
  const [current, setCurrent] = useState(0);
  const [showAll, setShowAll] = useState(false);

  const lit = (hovered || held).split(" ");
  const isLit = (note: number | null) => note !== null && lit.includes(String(note));
  const tabStop = Math.min(current, notes.length - 1);
  const isFolded = !showAll && notes.length > SHORT_LIST + NOT_WORTH_FOLDING;

  useLayoutEffect(() => {
    const element = root.current;
    const words = element?.querySelector("[data-words]");
    if (!element || !words) return;
    const align = () => alignNotes(element);
    align();
    // The words don't change size when the notes move, so this can't loop.
    const observer = new ResizeObserver(align);
    observer.observe(words);
    void document.fonts.ready.then(align);
    return () => observer.disconnect();
  }, [notes, pieces]);

  function hold(note: number) {
    setHeld(String(note));
    setCurrent(note);
  }

  function markFor(note: number) {
    return root.current?.querySelector<HTMLElement>(`[data-leads~="${note}"]`);
  }

  function noteFor(note: number) {
    return root.current?.querySelector<HTMLElement>(`[data-margin] [data-notes="${note}"]`);
  }

  /** Lights up a note and its mark, and scrolls to one of the two. */
  function goTo(place: "mark" | "note", note: number, moveFocus: boolean) {
    // Rendered right away: a folded note has to be there, and only the current one can take focus.
    flushSync(() => {
      if (place === "note" && note >= SHORT_LIST) setShowAll(true);
      hold(note);
    });
    const target = place === "note" ? noteFor(note) : markFor(note);
    bringIntoView(target);
    if (moveFocus) target?.focus({ preventScroll: true });
  }

  function onClick(event: MouseEvent) {
    const link = linkAt(event.target);
    const isSelecting = window.getSelection()?.isCollapsed === false;
    if (link && !isSelecting) goTo(isMark(link) ? "note" : "mark", innermost(link), false);
  }

  function onKeyDown(event: KeyboardEvent) {
    const link = linkAt(event.target);
    if (!link || event.metaKey || event.ctrlKey || event.altKey) return;
    const last = notes.length - 1;
    const moves: Record<string, number> = {
      ArrowRight: Math.min(tabStop + 1, last),
      ArrowDown: Math.min(tabStop + 1, last),
      ArrowLeft: Math.max(tabStop - 1, 0),
      ArrowUp: Math.max(tabStop - 1, 0),
      Home: 0,
      End: last,
    };
    const next = moves[event.key];
    if (event.key === "Enter") goTo(isMark(link) ? "note" : "mark", tabStop, true);
    else if (next !== undefined) goTo(isMark(link) ? "mark" : "note", next, true);
    else return;
    event.preventDefault();
  }

  function onBlur(event: FocusEvent) {
    if (!root.current?.contains(event.relatedTarget)) setHeld("");
  }

  const drawing = { "--pace": `${Math.min(90, 1800 / Math.max(1, notes.length))}ms` } as CSSProperties;
  return (
    <div
      ref={root}
      className="group/copy @container"
      style={drawing}
      onPointerOver={(event) => {
        if (event.pointerType === "mouse") setHovered(linkAt(event.target)?.dataset.notes ?? "");
      }}
      onPointerLeave={() => setHovered("")}
      onFocus={(event) => {
        const link = linkAt(event.target);
        if (link) hold(innermost(link));
      }}
      onBlur={onBlur}
      onClick={onClick}
      onKeyDown={onKeyDown}
    >
      <div className={notes.length > 0 ? "grid gap-y-5 @min-[34rem]:grid-cols-[minmax(0,1fr)_clamp(12.5rem,34%,17rem)]" : ""}>
        <div
          data-words
          role="group"
          aria-label={label}
          className={`relative self-start whitespace-pre-wrap [overflow-wrap:anywhere] ${size === "lg" ? "text-lg" : "text-base"} ${bare ? "" : "rounded-sm border border-rule bg-sheet px-5 py-4 @min-[26rem]:px-7 @min-[26rem]:py-6"}`}
        >
          {drawPieces({ text, start: 0, end: text.length, pieces, notes: [], leads: [], id, isLit, tabStop, draw })}
          {notes.length > 1 && (
            <p
              aria-hidden
              className="pointer-events-none absolute -bottom-3 left-4 hidden rounded-sm border border-edge bg-sheet px-2 py-0.5 text-xs whitespace-nowrap text-graphite group-has-[[data-notes]:focus-visible]/copy:block"
            >
              Arrow keys move between notes. Enter goes across.
            </p>
          )}
        </div>
        {notes.length > 0 && (
          <div className="relative @min-[34rem]:ml-5">
            <ol
              data-margin
              aria-label={`${label}, notes`}
              className="space-y-4 border-l-2 border-ink pl-4 @min-[34rem]:flow-root @min-[34rem]:h-full @min-[34rem]:space-y-0"
            >
              {notes.map((note, index) => (
                <Note
                  key={index}
                  note={note}
                  text={text}
                  index={index}
                  id={id}
                  lit={isLit(index)}
                  tabStop={index === tabStop}
                  isOnly={notes.length === 1}
                  folded={index >= SHORT_LIST && isFolded}
                  draw={draw}
                />
              ))}
            </ol>
            {isFolded && (
              <button
                type="button"
                onClick={() => {
                  flushSync(() => setShowAll(true));
                  noteFor(SHORT_LIST)?.focus({ preventScroll: true });
                }}
                className="mt-3 min-h-11 font-medium text-ink underline decoration-ink/40 underline-offset-4 hover:decoration-ink @min-[34rem]:hidden"
              >
                Show the other {notes.length - SHORT_LIST} notes
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function linkAt(target: EventTarget): HTMLElement | null {
  return target instanceof Element ? target.closest<HTMLElement>("[data-notes]") : null;
}

function isMark(link: HTMLElement): boolean {
  return link.dataset.leads !== undefined;
}

/** Words can sit inside two marks. The smaller one is what was pointed at. */
function innermost(link: HTMLElement): number {
  return Number(link.dataset.notes!.split(" ").at(-1));
}

interface Drawing {
  text: string;
  start: number;
  end: number;
  pieces: readonly MarkedPiece[];
  /** Notes of the marks around this stretch, outermost first. */
  notes: number[];
  /** Notes whose first mark begins right here. */
  leads: number[];
  id: string;
  isLit: (note: number | null) => boolean;
  tabStop: number;
  draw: boolean;
}

function drawPieces({ start, end, pieces, leads, ...rest }: Drawing): ReactNode[] {
  const { text, notes, id, isLit, tabStop, draw } = rest;
  const drawn: ReactNode[] = [];
  let at = start;
  let leading = leads;

  function plain(to: number) {
    if (to <= at) return;
    const words = text.slice(at, to);
    drawn.push(
      notes.length === 0 ? (
        words
      ) : (
        // Not an <a>, because nobody can start selecting text on one of those.
        <span
          key={at}
          role="link"
          data-notes={notes.join(" ")}
          data-leads={leading.join(" ")}
          aria-describedby={notes.map((note) => `${id}note-${note}`).join(" ")}
          tabIndex={leading.includes(tabStop) ? 0 : undefined}
          className="cursor-pointer rounded-[2px]"
        >
          {words}
        </span>
      ),
    );
    leading = [];
  }

  for (const piece of pieces) {
    plain(piece.start);
    drawn.push(
      <mark
        key={`${piece.start}-${piece.end}-${piece.kind}`}
        data-lit={isLit(piece.note) || undefined}
        data-line={piece.leads ? piece.note : undefined}
        className={`${STROKES[piece.kind]} ${draw ? "pencil-draw" : ""}`}
        style={draw ? ({ "--order": piece.note ?? 0 } as CSSProperties) : undefined}
      >
        {drawPieces({
          ...rest,
          start: piece.start,
          end: piece.end,
          pieces: piece.inner,
          notes: piece.note === null ? notes : [...notes, piece.note],
          leads: piece.leads ? [...leading, piece.note!] : leading,
        })}
      </mark>,
    );
    leading = [];
    at = piece.end;
  }
  plain(end);
  return drawn;
}

function Note({
  note,
  text,
  index,
  id,
  lit,
  tabStop,
  isOnly,
  folded,
  draw,
}: {
  note: MarginNote;
  text: string;
  index: number;
  id: string;
  lit: boolean;
  tabStop: boolean;
  /** With one note there is nothing to tell apart, so a phone doesn't repeat the words. */
  isOnly: boolean;
  /** Hidden on a phone until the creator asks for all of them. */
  folded: boolean;
  draw: boolean;
}) {
  const [first, ...others] = note.places;
  const quote = text.slice(first!.start, first!.end).replace(/\s+/g, " ").trim();
  const isCut = note.places.every((place) => place.kind === "strike");
  return (
    <li
      data-lit={lit || undefined}
      className={`group/note relative @min-[34rem]:mt-(--drop) @min-[34rem]:flow-root group-data-[dense]/copy:@min-[34rem]:h-[1.4375rem] ${folded ? "hidden" : ""} ${draw ? "pencil-appear" : ""}`}
      style={draw ? ({ "--order": index } as CSSProperties) : undefined}
    >
      <NoteLeader />
      <div
        id={`${id}note-${index}`}
        role="link"
        data-notes={index}
        tabIndex={tabStop ? 0 : undefined}
        className="-mx-2 block cursor-pointer rounded-sm px-2 py-1 text-ink group-data-lit/note:bg-wash @min-[34rem]:-my-1 group-data-[dense]/copy:@min-[34rem]:overflow-clip group-data-[dense]/copy:@min-[34rem]:text-ellipsis group-data-[dense]/copy:@min-[34rem]:whitespace-nowrap group-data-lit/note:group-data-[dense]/copy:@min-[34rem]:absolute group-data-lit/note:group-data-[dense]/copy:@min-[34rem]:inset-x-0 group-data-lit/note:group-data-[dense]/copy:@min-[34rem]:z-10 group-data-lit/note:group-data-[dense]/copy:@min-[34rem]:whitespace-normal"
      >
        <span className={isOnly ? "sr-only" : "block font-medium text-soot @min-[34rem]:sr-only"}>
          <span className={isCut ? STROKES.strike : ""}>
            {quote.length > 70 ? `${quote.slice(0, 68).trimEnd()}…` : quote}
          </span>
        </span>
        <span className="note">
          {note.text}
          {others.length > 0 && ` (${note.places.length}\u00A0places)`}
        </span>
      </div>
    </li>
  );
}

/**
 * Joins a note to the line of text it is about: a tick on the blue line at the
 * height of the mark, a tick at the note, and a thicker line between the two
 * while either one is pointed at. `--from` is how far the mark is from the note.
 */
function NoteLeader() {
  return (
    <span aria-hidden className="hidden @min-[34rem]:block">
      <span className="absolute top-[calc(0.65rem+var(--from,0px))] -left-[1.625rem] h-[2px] w-2 bg-ink" />
      <span className="absolute top-[0.65rem] -left-4 h-[2px] w-1.5 bg-ink group-data-lit/note:w-2" />
      <span className="absolute top-[calc(0.65rem+min(var(--from,0px),0px))] -left-[1.1875rem] hidden h-[calc(max(var(--from,0px),-1*var(--from,0px))+2px)] w-1 bg-ink group-data-lit/note:block" />
    </span>
  );
}

/** Reads where the marks ended up on screen and lines the notes up with them. */
function alignNotes(root: HTMLElement) {
  const words = root.querySelector<HTMLElement>("[data-words]");
  const margin = root.querySelector<HTMLElement>("[data-margin]");
  if (!words || !margin) return;
  const notes = Array.from(margin.children) as HTMLElement[];
  const space = words.offsetHeight;

  delete root.dataset.dense;
  let heights = notes.map((note) => note.offsetHeight);
  let gap = 12;
  const needed = heights.reduce((total, height) => total + height + gap, -gap);
  if (needed > space + OVERHANG.dense) {
    root.dataset.dense = "";
    heights = notes.map((note) => note.offsetHeight);
    gap = 6;
  }

  // Read together with the marks: the changes above can make the page scroll.
  const top = words.getBoundingClientRect().top;
  const wanted = notes.map((note, index) => {
    const line = words.querySelector(`[data-line="${index}"]`)?.getClientRects()[0];
    const halfALine = parseFloat(getComputedStyle(note.querySelector(".note")!).lineHeight) / 2;
    return line ? line.top + line.height / 2 - top - halfALine : 0;
  });
  const tops = placeNotes(wanted, heights, space + OVERHANG.easy, gap);
  tops.forEach((noteTop, index) => {
    const previousEnd = index === 0 ? 0 : tops[index - 1]! + heights[index - 1]!;
    notes[index]!.style.setProperty("--drop", `${noteTop - previousEnd}px`);
    notes[index]!.style.setProperty("--from", `${wanted[index]! - noteTop}px`);
  });
}
