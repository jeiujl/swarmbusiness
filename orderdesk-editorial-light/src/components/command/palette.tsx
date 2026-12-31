"use client";

import clsx from "clsx";
import { Command as Cmdk } from "cmdk";
import { ArrowLeft, ChevronRight, CornerDownLeft, ScanText, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, type ClipboardEvent, type KeyboardEvent, type ReactNode } from "react";
import { closeOverlay, useOverlay } from "@/components/shell/overlay";
import { EVERYWHERE, GO_TO, SIGN_IN } from "@/components/shell/use-global-commands";
import { IconButton, Kbd, Quoted, toast, useBackdrop, useModal } from "@/components/ui";
import { matchCommands, useCommandList, type Command } from "@/lib/commands";
import { plural } from "@/lib/format";
import { useDesk } from "@/lib/store";
import type { Entry, EntryGroup, Subject } from "./entry";
import { rememberPick, useRecent } from "./recent";
import { useSubjectPage } from "./subject-page";
import { useThings } from "./use-things";

/** Longer than anyone types when they are looking for something. */
const LOOKS_LIKE_A_REQUEST = 60;

const asEntry = (command: Command): Entry => ({
  key: `command:${command.id}`,
  icon: command.icon ?? CornerDownLeft,
  title: command.label,
  keys: command.keys,
  disabled: command.disabled,
  run: command.run,
});

/** Commands under their headings: this screen's own first, then the ones that work anywhere. */
function useCommandGroups(query: string): EntryGroup[] {
  const all = useCommandList();
  return useMemo(() => {
    const listed = matchCommands(all.filter((c) => !c.unlisted), query);
    const headings = [...new Set(listed.map((c) => c.group))];
    const last = [EVERYWHERE, GO_TO, SIGN_IN];
    const ordered = [
      ...headings.filter((heading) => !last.includes(heading)),
      ...last.filter((heading) => headings.includes(heading)),
    ];
    return ordered.map((heading) => ({
      heading,
      entries: listed.filter((c) => c.group === heading).map(asEntry),
    }));
  }, [all, query]);
}

export function CommandPalette() {
  const open = useOverlay((s) => s.open === "palette");
  const dialog = useModal(open);
  const backdrop = useBackdrop(closeOverlay);
  return (
    <dialog
      ref={dialog}
      aria-label="Command palette"
      onClose={() => {
        if (useOverlay.getState().open === "palette") closeOverlay();
      }}
      {...backdrop}
      className="mx-auto mt-[max(1rem,11dvh)] mb-auto h-[min(520px,78dvh)] w-[calc(100vw-2rem)] max-w-[680px] overflow-hidden rounded-panel bg-paper text-ink shadow-pop backdrop:bg-ink/20 open:flex open:animate-pop open:flex-col"
    >
      {open ? <Palette /> : null}
    </dialog>
  );
}

function Palette() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState("");
  const [pasted, setPasted] = useState<string | null>(null);
  const [subject, setSubject] = useState<Subject | null>(null);

  const commands = useCommandGroups(subject ? "" : query);
  const things = useThings();
  const recent = useRecent();
  const page = useSubjectPage(subject);

  const long = pasted ?? (query.length > LOOKS_LIKE_A_REQUEST ? query : null);

  const groups = useMemo((): EntryGroup[] => {
    if (page) {
      const words = query.toLowerCase().split(/\s+/).filter(Boolean);
      const entries = page.entries.filter(({ title }) => words.every((w) => title.toLowerCase().includes(w)));
      return [{ heading: page.title, entries }];
    }
    if (long) return [];
    if (query.trim()) return [...commands, ...things.search(query)];
    const everything = new Map(commands.flatMap((group) => group.entries).map((entry) => [entry.key, entry]));
    const lately = recent.flatMap((key) => everything.get(key) ?? things.byKey(key) ?? []);
    return [{ heading: "Recent", entries: lately.map((entry) => ({ ...entry, key: `recent:${entry.key}` })) }, ...commands];
  }, [page, long, query, commands, things, recent]);

  const entries = groups.flatMap((group) => group.entries);
  const at = entries.find((entry) => entry.key === picked);

  const choose = (entry: Entry) => {
    if (entry.disabled) return;
    if (!subject) rememberPick(entry.key.replace(/^recent:/, ""));
    // Closed first, so that whatever the command opens or focuses is not behind this.
    closeOverlay();
    entry.run();
  };
  const show = (next: Subject | null) => {
    setSubject(next);
    setQuery("");
    setPasted(null);
  };
  const readPasted = async () => {
    closeOverlay();
    // Every page has the palette, and few visits paste into it.
    const { readText } = await import("@/lib/intake/pasted");
    const refused = useDesk.getState().open(readText(long!, new Date()));
    if (refused) toast({ tone: "check", title: refused.title, body: refused.help });
    else router.push("/");
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Tab" && !event.shiftKey && at?.subject) {
      event.preventDefault();
      show(at.subject);
    } else if (event.key === "Backspace" && query === "" && (subject || pasted)) {
      event.preventDefault();
      show(null);
    } else if (event.key === "Escape" && (subject || pasted)) {
      // One step back. Escape again closes.
      event.preventDefault();
      event.stopPropagation();
      show(null);
    }
  };
  // An input drops line breaks, and a request without them is hard to read.
  const onPaste = (event: ClipboardEvent) => {
    const text = event.clipboardData.getData("text/plain").trim();
    if (subject || (!text.includes("\n") && text.length <= LOOKS_LIKE_A_REQUEST)) return;
    event.preventDefault();
    setPasted(text);
    setQuery("");
  };

  return (
    <Cmdk
      label="Command palette"
      shouldFilter={false}
      loop
      value={picked}
      onValueChange={setPicked}
      onKeyDown={onKeyDown}
      className="flex min-h-0 flex-1 flex-col outline-none"
    >
      <div className="flex h-14 shrink-0 items-center gap-1 border-b border-line px-2">
        {subject || pasted ? (
          <IconButton label="Back" icon={<ArrowLeft className="size-4" />} onClick={() => show(null)} />
        ) : (
          <span className="flex size-8 shrink-0 items-center justify-center text-ink-3">
            <Search aria-hidden="true" className="size-4" />
          </span>
        )}
        <Cmdk.Input
          data-autofocus
          value={query}
          onValueChange={(next) => {
            setQuery(next);
            setPasted(null);
          }}
          onPaste={onPaste}
          placeholder={
            page ? `What to do with ${page.title}` : pasted ? "Pasted text" : "Search or type a command"
          }
          className="h-full min-w-0 flex-1 bg-transparent px-1 text-lead text-ellipsis outline-none"
        />
      </div>

      <Cmdk.List className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
        {page ? <div className="mx-2 mt-1 mb-2 border-b border-line pb-4">{page.facts}</div> : null}
        {long ? <PastedText text={long} onRead={readPasted} /> : null}
        {groups.map((group) =>
          group.entries.length === 0 ? null : (
            <Cmdk.Group
              key={group.heading}
              heading={page ? undefined : group.heading}
              className="mb-1 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pt-2.5 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:text-small [&_[cmdk-group-heading]]:text-ink-3"
            >
              {group.entries.map((entry) => (
                <Row key={entry.key} entry={entry} onChoose={choose} onMore={show} />
              ))}
            </Cmdk.Group>
          ),
        )}
        {entries.length === 0 && !long ? (
          <p className="px-2.5 py-6 text-ink-2">
            {page
              ? "Nothing here by that name."
              : `Nothing found for “${query.trim()}”. Try part of a number, an account or what you want to do.`}
          </p>
        ) : null}
      </Cmdk.List>

      <footer className="flex h-10 shrink-0 items-center gap-5 border-t border-line px-4 text-small text-ink-3 max-sm:hidden">
        <Hint keys="enter">{at?.subject ? "Open" : "Run"}</Hint>
        {at?.subject ? <Hint keys="tab">More about it</Hint> : null}
        <Hint keys="escape">{subject || pasted ? "Back" : "Close"}</Hint>
      </footer>
    </Cmdk>
  );
}

const Hint = ({ keys, children }: { keys: string; children: ReactNode }) => (
  <span className="flex items-center gap-1.5">
    <Kbd keys={keys} />
    {children}
  </span>
);

const ROW =
  "group flex min-h-10 cursor-pointer items-center gap-3 rounded-control px-2.5 py-2 outline-none data-[selected=true]:bg-well touch:min-h-11";

function Row({
  entry,
  onChoose,
  onMore,
}: {
  entry: Entry;
  onChoose: (entry: Entry) => void;
  onMore: (subject: Subject) => void;
}) {
  const { key, icon: Icon, title, detail, end, keys, disabled, subject } = entry;
  return (
    <Cmdk.Item value={key} onSelect={() => onChoose(entry)} aria-disabled={disabled ? true : undefined} className={ROW}>
      <Icon aria-hidden="true" className="size-4 shrink-0 text-ink-3" />
      {/* On a phone what it is, or why it cannot run, gets a row of its own. */}
      <span className={clsx("flex min-w-0 flex-1 items-baseline gap-x-2.5 max-sm:flex-col max-sm:items-stretch", disabled && "text-ink-3")}>
        <span className={clsx("truncate", detail ? "shrink-0 font-medium sm:max-w-[60%]" : "min-w-0")}>{title}</span>
        {detail ? <span className="min-w-0 truncate text-small text-ink-2">{detail}</span> : null}
        {disabled ? <span className="text-small sm:ml-auto sm:shrink-0">{disabled}</span> : null}
      </span>
      {end ? <span className="flex shrink-0 items-center text-small text-ink-2">{end}</span> : null}
      {keys && !disabled ? <Kbd keys={keys} className="shrink-0 max-sm:hidden" /> : null}
      {subject ? (
        <button
          type="button"
          tabIndex={-1}
          aria-label={`More about ${title}`}
          onClick={(event) => {
            event.stopPropagation();
            onMore(subject);
          }}
          className="-my-1 -mr-1.5 flex size-7 shrink-0 items-center justify-center rounded-tag text-ink-3 opacity-0 group-data-[selected=true]:opacity-100 hover:bg-line hover:text-ink touch:size-10 touch:opacity-100"
        >
          <ChevronRight aria-hidden="true" className="size-4" />
        </button>
      ) : null}
    </Cmdk.Item>
  );
}

function PastedText({ text, onRead }: { text: string; onRead: () => void }) {
  const lines = text.split("\n").filter((line) => line.trim()).length;
  return (
    <>
      <Cmdk.Item value="read-pasted" onSelect={onRead} className={ROW}>
        <ScanText aria-hidden="true" className="size-4 shrink-0 text-ink-3" />
        <span className="flex-1 font-medium">Read this as a request</span>
        <span className="text-small text-ink-2">{plural(lines, "line")} of text</span>
      </Cmdk.Item>
      <p className="mx-2.5 mt-2 line-clamp-[12] whitespace-pre-line">
        <Quoted>{text}</Quoted>
      </p>
    </>
  );
}
