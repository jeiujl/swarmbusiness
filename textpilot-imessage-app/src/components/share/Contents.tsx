"use client";

import { Check } from "@phosphor-icons/react";
import { useEffect, useId, useRef } from "react";
import { PHOTO_NAME } from "@/lib/share/alt";
import { outcomeOf } from "@/lib/share/outcome";
import { messagesOf, offeredAcross, offeredFrom } from "@/lib/share/pick";
import { summarize } from "@/lib/sim/summary";
import type { Message, SimTime } from "@/lib/sim/types";
import { choose, toggle, useStudio, type Focus } from "./studio";

/** What the visitor typed to start an errand. It's how they'll remember it. */
const opener = (own: Message[]) => {
  const first = own.find((m) => m.from === "me" && m.kind === "text");
  return first?.kind === "text" ? first.text : "Reminder";
};

/** Which errand to show, when there's more than one. */
function Errands() {
  const { story, errands, focus } = useStudio((s) => s.now)!;
  const row = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const on = row.current?.querySelector<HTMLElement>("[aria-pressed='true']");
    if (!on || !row.current) return;
    // Only the row scrolls. scrollIntoView would move the page as well.
    row.current.scrollTo({ left: on.offsetLeft - (row.current.clientWidth - on.clientWidth) / 2 });
  }, [focus, errands.length]);

  if (errands.length < 2) return null;
  const finished = errands.filter((i) => outcomeOf(story.exchanges[i], story.turns).weight >= 40).length;
  const pill = (to: Focus, label: string) => (
    <button key={to} type="button" className="share-pill" aria-pressed={focus === to} onClick={() => choose(to)}>
      <span>{label}</span>
    </button>
  );
  return (
    <div ref={row} className="share-pills" role="group" aria-label="Which part of your conversation">
      {finished > 1 && pill("highlights", "Highlights")}
      {errands.map((i) => pill(i, opener(messagesOf(story, story.exchanges[i]))))}
    </div>
  );
}

function RowBody({ message, now }: { message: Message; now: SimTime }) {
  switch (message.kind) {
    case "text":
    case "marker":
      return message.text;
    case "photo":
      return PHOTO_NAME[message.photo];
    case "card": {
      const { title, lines, status } = summarize(message.card, now);
      return (
        <>
          <strong>{title}</strong>
          <span>{status ?? lines[0]}</span>
        </>
      );
    }
  }
}

/** Every message in the errand, with the ones on the poster ticked. */
function Messages() {
  const { story, focus, errands, pick, scene } = useStudio((s) => s.now)!;
  const offered = focus === "highlights" ? offeredAcross(story, errands.map((i) => story.exchanges[i])) : offeredFrom(story, story.exchanges[focus]);
  return (
    <ul className="share-thread" aria-label="Messages in the picture">
      {offered.map((m) => (
        <li key={m.id}>
          <label className="share-row" data-from={m.kind === "marker" ? "note" : m.from}>
            <input type="checkbox" checked={pick.has(m.id)} onChange={() => toggle(m.id)} />
            <span className="share-tick" aria-hidden="true">
              <Check weight="bold" size={12} />
            </span>
            <span className="share-line" data-kind={m.kind}>
              <span className="sr-only">{m.from === "me" ? "You: " : "TextPilot: "}</span>
              <RowBody message={m} now={scene.now} />
            </span>
          </label>
        </li>
      ))}
    </ul>
  );
}

/** What a stranger gets to see, before anything is shared. */
function Public() {
  const link = useStudio((s) => s.link);
  const own = useStudio((s) => s.now!.hand !== null || s.now!.lines[s.now!.focus] !== undefined);
  return (
    <p className="text-note text-ink-2">
      The picture and the clip show only what’s ticked.{" "}
      {link?.ok && (
        <>
          The link plays all of it back, ticked or not
          {link.extra.length > 0 && <>, and carries {link.extra.map((text) => `“${text}”`).join(" and ")} too, because a reply depends on it</>}.{" "}
          {own && "It writes its own words. "}
          <a href={link.url} target="_blank" rel="noopener" className="share-look">
            See what they’ll see
          </a>
        </>
      )}
      {link?.ok && link.hidden && " Email addresses, phone numbers and anything that looked private are swapped for made-up ones."}
    </p>
  );
}

export function Contents() {
  const id = useId();
  return (
    <section aria-labelledby={id} className="share-contents">
      <h3 id={id} className="text-body font-semibold">
        Pick what goes in
      </h3>
      <Errands />
      <Messages />
      <Public />
    </section>
  );
}
