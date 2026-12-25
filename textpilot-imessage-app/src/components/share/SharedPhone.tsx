"use client";

import { type RefObject, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { PhoneFrame } from "@/components/phone/PhoneFrame";
import { StaticThread } from "@/components/phone/StaticThread";
import { StatusBar } from "@/components/phone/StatusBar";
import { PilotMark } from "@/components/ui/PilotMark";
import { UnsentText } from "@/components/ui/UnsentText";
import { SITE } from "@/content/site";
import type { Opened } from "@/lib/share/opened";
import { cameFrom } from "@/lib/share/referral";
import { replayOf, type Frame } from "@/lib/share/replay";
import { storyOf } from "@/lib/share/story";
import "@/components/phone/messages.css";
import "./shared.css";

/** Waiting to be seen, playing, or finished with everything on screen. */
type Mode = "waiting" | "playing" | "done";

/** How much of the phone has to be on screen before it's worth starting. */
const ENOUGH = 0.4;
/** Settles like the thread does when something new comes in. */
const SETTLE: KeyframeAnimationOptions = { duration: 460, easing: "cubic-bezier(0.3, 0.9, 0.2, 1)", composite: "add" };
const FADE = 170;

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Shows the end of the thread, and keeps where that put it to tell the reader's own scrolling from this. */
function toEnd(el: HTMLElement, top: RefObject<number>) {
  el.scrollTop = el.scrollHeight;
  top.current = el.scrollTop;
}

function Dots({ after }: { after: Frame["messages"][number] | undefined }) {
  const gap = !after ? "first" : after.kind === "marker" ? "after-marker" : after.from === "pilot" ? "same" : "other";
  return (
    <div className="phone-row" data-gap={gap}>
      <div className="phone-dots" role="img" aria-label={`${SITE.name} is typing`}>
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}

/** Goes back to the start, or straight to the end. */
function Control({ mode, onClick }: { mode: Mode; onClick: () => void }) {
  const done = mode === "done";
  return (
    <button type="button" className="phone-round glass shared-control" data-at="end" aria-label={done ? "Play it again" : "Skip to the end"} onClick={onClick}>
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {done ? (
          <path d="M6.1 7.2A8.1 8.1 0 1 1 3.9 12.9M5.4 3.4v4.4h4.4" />
        ) : (
          <>
            <path d="M6.6 6.4v11.2L15.2 12Z" fill="currentColor" />
            <path d="M18.4 6.2v11.6" />
          </>
        )}
      </svg>
    </button>
  );
}

/** Someone else's conversation, played on a phone from the texts they sent. */
export function SharedPhone({ base, inputs, code, next }: Pick<Opened, "base" | "inputs" | "code" | "next">) {
  const frames = useMemo(() => replayOf(storyOf(base, inputs)), [base, inputs]);
  const end = frames.length - 1;
  // The server sends it finished, so it's there to read with or without scripts.
  const [{ mode, at }, set] = useState<{ mode: Mode; at: number }>({ mode: "waiting", at: end });
  const [seen, setSeen] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  /** Until the reader scrolls back to see something again. */
  const following = useRef(true);
  const top = useRef(0);
  const last = useRef({ at: end, ids: new Set<string>() });
  const { messages, typing, now } = frames[at];

  // Whoever sent the link gets the credit if the reader signs up.
  useEffect(() => cameFrom(code), [code]);

  useEffect(() => {
    const still = new URLSearchParams(location.search).get("auto") === "0" || calm();
    const watch = new IntersectionObserver(
      ([entry]) => {
        setSeen(entry.isIntersecting);
        set((was) => {
          if (was.mode !== "waiting") return was;
          if (still) return { mode: "done", at: end };
          return entry.intersectionRatio >= ENOUGH ? { mode: "playing", at: 0 } : was;
        });
      },
      { threshold: [0, ENOUGH] },
    );
    watch.observe(stage.current!);
    return () => watch.disconnect();
  }, [end]);

  useEffect(() => {
    if (mode !== "playing" || !seen) return;
    const timer = setTimeout(() => set({ mode: at + 1 === end ? "done" : "playing", at: at + 1 }), (frames[at + 1].at - frames[at].at) * 1000);
    return () => clearTimeout(timer);
  }, [mode, seen, at, end, frames]);

  // Anything that wasn't there a moment ago arrives, and the thread moves up to make room.
  useLayoutEffect(() => {
    const el = scroller.current!;
    const was = last.current;
    const step = at - was.at;
    if (step > 0) {
      for (const m of messages) {
        if (was.ids.has(m.id)) continue;
        const row = el.querySelector<HTMLElement>(`[data-message-id="${m.id}"]`);
        if (row) row.dataset.fresh = step > 1 || m.kind === "marker" ? "quiet" : m.from;
      }
    }
    last.current = { at, ids: new Set(messages.map((m) => m.id)) };
    if (!following.current) return;
    const from = el.scrollTop;
    toEnd(el, top);
    const moved = el.scrollTop - from;
    if (step === 1 && moved > 0 && !calm()) list.current!.animate([{ transform: `translateY(${moved}px)` }, { transform: "translateY(0)" }], SETTLE);
  }, [at, messages, mode]);

  // Cards grow and shrink in their own time.
  useEffect(() => {
    const resized = new ResizeObserver(() => {
      if (following.current) toEnd(scroller.current!, top);
    });
    resized.observe(list.current!);
    return () => resized.disconnect();
  }, []);

  const control = () => {
    following.current = true;
    if (mode !== "done") return set({ mode: "done", at: end });
    const start = () => set({ mode: "playing", at: 0 });
    list.current!.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE, easing: "ease-out" }).finished.then(start, start);
  };

  return (
    <div ref={stage} id="thread" tabIndex={-1} className="shared-stage">
      <PhoneFrame className="shared-phone" data-testid="shared-phone">
        <div className="phone-app shared-app" data-mode={mode}>
          <div
            ref={scroller}
            className="phone-scroller"
            role="group"
            aria-label="The conversation"
            tabIndex={0}
            onScroll={(e) => {
              const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
              const left = scrollHeight - clientHeight - scrollTop;
              // Only a reader goes up. A card that's still growing leaves the end behind without moving anything.
              if (scrollTop < top.current) following.current = left < 1;
              else if (left < 24) following.current = true;
              top.current = scrollTop;
            }}
          >
            <div ref={list} className="phone-list shared-list">
              <StaticThread messages={messages} now={now} />
              {typing && <Dots after={messages.at(-1)} />}
              {mode !== "playing" && (
                <div className="shared-turn">
                  <p className="phone-marker">
                    <b>Your turn</b>
                  </p>
                  <UnsentText {...next} />
                </div>
              )}
            </div>
          </div>
          <div className="phone-dissolve" aria-hidden="true" />
          <div className="phone-header">
            <div className="phone-contact">
              <PilotMark size={60} busy={typing} />
              <span className="phone-name glass">{SITE.name}</span>
            </div>
            <Control mode={mode} onClick={control} />
          </div>
          <StatusBar now={now} />
          <span className="phone-home" aria-hidden="true" />
        </div>
      </PhoneFrame>
    </div>
  );
}
