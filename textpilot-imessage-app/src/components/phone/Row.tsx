"use client";

import { memo, useId } from "react";
import { SITE } from "@/content/site";
import { fmtTime } from "@/lib/sim/clock";
import { showItem } from "@/lib/sim/page";
import type { Message, SimTime } from "@/lib/sim/types";
import { Memory } from "./glyphs";
import type { Gap, Placed } from "./grouping";
import { MessageBody } from "./MessageBody";
import { TapbackBadge } from "./Tapback";

/** The day in semibold, then the time, the way Messages sets it. */
export function Stamp({ text }: { text: string }) {
  const at = text.search(/ \d{1,2}:\d\d [AP]M$/);
  return at < 0 ? (
    <b>{text}</b>
  ) : (
    <>
      <b>{text.slice(0, at)}</b>
      {text.slice(at)}
    </>
  );
}

export function Remembered({ text }: { text: string }) {
  return (
    <>
      <Memory scale={0.56} />
      <span>
        <b>Remembered:</b> {text}
      </span>
    </>
  );
}

/** The small centred lines: the time, and what was just learned. */
const Marker = memo(function Marker({ message: m, gap, glance }: { message: Extract<Message, { kind: "marker" }>; gap: Gap; glance: boolean }) {
  const { itemId } = m;
  return (
    <div className="phone-row phone-marker" data-row={m.id} data-message-id={m.id} data-from={m.from} data-kind="marker" data-gap={gap}>
      {m.tone === "time" ? (
        <Stamp text={m.text} />
      ) : itemId && !glance ? (
        <button type="button" className="phone-remembered" onClick={() => showItem(itemId)}>
          <Remembered text={m.text} />
        </button>
      ) : (
        <span className="phone-remembered">
          <Remembered text={m.text} />
        </span>
      )}
    </div>
  );
});

type RowProps = {
  message: Exclude<Message, { kind: "marker" }>;
  gap: Gap;
  tail: boolean;
  receiptWord?: string;
  receiptTime?: string;
  now: SimTime;
  /** The one message the Tab key stops at. Arrow keys move from there. */
  current: boolean;
  /** Its reactions are open, so it is shown lifted above the thread instead. */
  lifted: boolean;
  glance: boolean;
};

const Row = memo(function Row({ message: m, gap, tail, receiptWord, receiptTime, now, current, lifted, glance }: RowProps) {
  const body = useId();
  return (
    <div
      className="phone-row"
      role="group"
      aria-label={`${m.from === "me" ? "You" : SITE.name}, ${fmtTime(m.at)}`}
      aria-describedby={body}
      data-row={m.id}
      data-message-id={m.id}
      data-from={m.from}
      data-kind={m.kind}
      data-gap={gap}
      data-lifted={lifted || undefined}
      data-tapback={m.tapback ? "" : undefined}
      tabIndex={glance ? undefined : current ? 0 : -1}
    >
      <div className="phone-hold" id={body}>
        <MessageBody message={m} tail={tail} now={now} />
        {m.tapback && <TapbackBadge id={m.tapback} by={m.from === "me" ? "pilot" : "me"} />}
      </div>
      {receiptWord && (
        <div className="phone-receipt" key={receiptWord} data-word={receiptWord}>
          <b>{receiptWord}</b> {receiptTime}
        </div>
      )}
      <time className="phone-time" data-time="" aria-hidden="true">
        {fmtTime(m.at)}
      </time>
    </div>
  );
});

export function PlacedRow({
  placed: p,
  now,
  ...rest
}: { placed: Placed } & Pick<RowProps, "now" | "current" | "lifted" | "glance">) {
  if (p.message.kind === "marker") return <Marker message={p.message} gap={p.gap} glance={rest.glance} />;
  return (
    <Row
      message={p.message}
      gap={p.gap}
      tail={p.tail}
      receiptWord={p.receipt?.word}
      receiptTime={p.receipt?.time}
      // Only cards say when things are, so only they need to hear about time passing.
      now={p.message.kind === "card" ? now : 0}
      {...rest}
    />
  );
}
