"use client";

import { animate } from "motion/react";
import { useLayoutEffect, useRef } from "react";
import { StaticThread } from "@/components/phone/StaticThread";
import { Bubble } from "@/components/ui/Bubble";
import { spring } from "@/lib/motion";
import { isCalm } from "./calm";
import { conversation, decided, draft, useRehearsal } from "./draftThread";

const slide = (el: Element, x: number, y: number) => animate(el, { x: [x, 0], y: [y, 0] }, spring.smooth);

/**
 * Two phones, one message between them. On the left is the visitor's thread with
 * a draft waiting in it. On the right is what Sam has seen, which is nothing
 * until the visitor says so.
 */
export function Rehearsal() {
  return (
    <div className="landing-both">
      <YourThread />
      <SamsPhone />
    </div>
  );
}

function YourThread() {
  const { world, typing, busy, say, again } = useRehearsal();
  const panel = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const height = useRef(0);
  /** Where the answer that was just tapped stood, until its bubble takes over from there. */
  const tapped = useRef<DOMRect | null>(null);

  const messages = conversation(world);
  const over = decided(world);
  const answers = over ? [] : world.offers;

  // The thread hangs from its last line. When that moves, everything above it glides rather than jumps.
  useLayoutEffect(() => {
    const el = list.current!;
    const grew = height.current ? el.offsetHeight - height.current : 0;
    height.current = el.offsetHeight;
    const from = tapped.current;
    tapped.current = null;
    if (isCalm()) return;

    const mine = from && [...el.querySelectorAll<HTMLElement>('[data-from="me"] .bubble')].at(-1);
    if (mine) {
      const to = mine.getBoundingClientRect();
      slide(mine, from.right - to.right, from.top - to.top - grew);
    }
    if (grew) slide(el, 0, grew);
  }, [world, typing]);

  const answer = (text: string, button: HTMLElement) => {
    tapped.current = button.getBoundingClientRect();
    // The room the answers took is where the reply goes, so nothing drops down in between.
    list.current!.style.minHeight = `${list.current!.offsetHeight}px`;
    // The button is about to go. Keep the place for whoever is on a keyboard.
    panel.current!.focus({ preventScroll: true });
    void say(text);
  };

  return (
    <figure>
      <figcaption id="your-thread" className="text-small text-ink-2">
        Your thread
      </figcaption>
      <div ref={panel} tabIndex={-1} role="group" aria-labelledby="your-thread" className="landing-thread outline-none">
        <div ref={list} aria-live="polite">
          <StaticThread messages={messages} now={world.now} />
          {typing && (
            <div className="landing-dots" data-after={messages.at(-1)?.from} aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
          )}
          {answers.length > 0 && (
            <ul aria-label="Your answer" className="landing-queue landing-answers">
              {answers.map((text) => (
                <li key={text}>
                  <Bubble as="button" tone="tint" onClick={(e: React.MouseEvent<HTMLButtonElement>) => answer(text, e.currentTarget)}>
                    {text}
                  </Bubble>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      {over && !busy && (
        <button
          type="button"
          className="landing-again landing-link text-small"
          onClick={() => {
            list.current!.style.minHeight = "";
            panel.current!.focus({ preventScroll: true });
            again();
          }}
        >
          Do it again
        </button>
      )}
    </figure>
  );
}

function SamsPhone() {
  const { state, body, reply } = draft(useRehearsal((r) => r.world));
  const landed = useRef<HTMLDivElement>(null);
  const out = state === "sent" || state === "replied";

  // It leaves from the draft, because that is the thing that was approved.
  useLayoutEffect(() => {
    const el = landed.current;
    const card = document.querySelector('.landing-thread [data-card="outbound"]');
    if (!out || !el || !card || isCalm()) return;
    const from = card.getBoundingClientRect();
    const to = el.getBoundingClientRect();
    const y = from.top + (from.height - to.height) / 2 - to.top;
    animate(el, { x: [from.left - to.left, 0], y: [y, 0] }, { ...spring.smooth, visualDuration: 0.55 });
  }, [out]);

  return (
    <figure>
      <figcaption className="text-small text-ink-2">Sam’s phone</figcaption>
      <div className="landing-sam">
        <p className="landing-sam-you">
          <span aria-hidden="true">Y</span>
          You
        </p>
        {out ? (
          <div>
            <div ref={landed}>
              <Bubble side="left" tone="gray">
                {body}
              </Bubble>
            </div>
            {reply && (
              <div className="landing-sam-reply">
                <Bubble>{reply.text}</Bubble>
              </div>
            )}
          </div>
        ) : (
          <p className="landing-sam-empty">{state === "discarded" ? "Nothing. Sam will never know." : "Nothing yet. That’s up to you."}</p>
        )}
      </div>
    </figure>
  );
}
