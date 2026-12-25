"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { sim, useSim } from "@/lib/sim/store";
import { summarize } from "@/lib/sim/summary";
import type { Message, Tapback } from "@/lib/sim/types";
import { Check, Copy } from "./glyphs";
import { place } from "./grouping";
import { MessageBody } from "./MessageBody";
import type { Screen } from "./screen";
import { clamp } from "./spring";
import { TapbackBadge } from "./Tapback";
import { TapbackGlyph, TAPBACKS } from "./TapbackGlyph";
import { useDialog } from "./useDialog";

const BAR = 58;
const MENU = 52;
const AIR = 12;

const wordsOf = (m: Message, now: number) => {
  if (m.kind === "text" || m.kind === "marker") return m.text;
  if (m.kind === "photo") return m.alt;
  const s = summarize(m.card, now);
  return [s.title, ...s.lines, ...(s.status ? [s.status] : [])].join("\n");
};

/** Where a message stands on the screen, and where it can stand with room for the bar and the menu. */
export type Lifted = { id: string; left: number; top: number; width: number; to: number; pressed: number; room: number };

/** Measure a message just before it lifts off. */
export function liftOff(id: string, { app, stage }: Screen): Lifted | null {
  const hold = app?.querySelector<HTMLElement>(`[data-row="${CSS.escape(id)}"] > .phone-hold`);
  if (!app || !stage || !hold) return null;
  const home = app.getBoundingClientRect();
  // A finger holds it pressed in, around its middle. It lifts off at its own size.
  const at = hold.getBoundingClientRect();
  const own = getComputedStyle(hold);
  const width = parseFloat(own.width);
  const height = parseFloat(own.height);
  const top = (at.top + at.height / 2 - home.top) / stage.scale - height / 2;
  const high = (app.querySelector<HTMLElement>(".phone-contact")?.offsetTop ?? 0) + BAR + AIR;
  const end = app.offsetHeight - 28 - MENU;
  const low = end - AIR - height;
  const to = high > low ? high : clamp(top, high, low);
  return {
    id,
    left: (at.left + at.width / 2 - home.left) / stage.scale - width / 2,
    top,
    width,
    to,
    pressed: at.width / stage.scale / width,
    room: end - to,
  };
}

/** Hold a message and it lifts off the thread, with six ways to answer it without words. */
export function Reactions({ at, onClose }: { at: Lifted; onClose: () => void }) {
  const messages = useSim((s) => s.world.messages);
  const now = useSim((s) => s.world.now);
  const placed = place(messages).find((p) => p.message.id === at.id);
  const box = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  useDialog(box, onClose, { arrows: true });

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(onClose, 620);
    return () => clearTimeout(timer);
  }, [copied, onClose]);

  if (!placed || placed.message.kind === "marker") return null;
  const m = placed.message;
  const mine = m.from === "me";

  const react = (tapback: Tapback) => {
    // On their own messages the mark belongs to TextPilot, so a visitor can only answer what it said.
    sim().react(m.id, m.tapback === tapback ? null : tapback);
    onClose();
  };
  const copy = () => {
    navigator.clipboard?.writeText(wordsOf(m, now)).then(
      () => setCopied(true),
      () => onClose(),
    );
  };

  return (
    <div className="phone-shade" data-kind="reactions" onClick={(e) => !(e.target as Element).closest("button, .phone-lifted") && onClose()}>
      <div
        ref={box}
        className="phone-reactions"
        role="dialog"
        aria-modal="true"
        aria-label="React to this message"
        data-side={mine ? "right" : "left"}
        style={{ left: at.left, top: at.to, width: at.width, "--from": `${at.top - at.to}px`, "--pressed": at.pressed, "--room": `${at.room}px` } as CSSProperties}
      >
        <div className="phone-tapbacks" role="toolbar" aria-label="Reactions">
          {TAPBACKS.map((t, i) => (
            <button key={t.id} type="button" aria-label={t.name} aria-pressed={m.tapback === t.id} style={{ "--i": i } as CSSProperties} onClick={() => react(t.id)}>
              <TapbackGlyph id={t.id} size={27} />
            </button>
          ))}
        </div>
        <div className="phone-lifted" data-kind={m.kind} inert>
          <MessageBody message={m} tail={placed.tail} now={now} />
          {m.tapback && <TapbackBadge id={m.tapback} by={mine ? "pilot" : "me"} />}
        </div>
        <div className="phone-context">
          <button type="button" onClick={copy}>
            {copied ? <Check /> : <Copy scale={0.95} />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>
    </div>
  );
}
