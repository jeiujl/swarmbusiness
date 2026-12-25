"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { SITE } from "@/content/site";
import { SCENARIO_ORDER, SCENARIOS } from "@/lib/sim/data";
import { originOf, textFromPage } from "@/lib/sim/page";
import { sim, useSim, type Origin } from "@/lib/sim/store";
import type { Message } from "@/lib/sim/types";
import { fade, outOfDots, pop } from "./arrive";
import { flyPhoto, flyText } from "./flight";
import { listenForGestures } from "./gestures";
import { place, type Gap } from "./grouping";
import { Offers } from "./Offers";
import { PlacedRow } from "./Row";
import type { Screen, Surface } from "./screen";
import { Stage, type Arrival } from "./stage";

const TYPING = "typing";

/** Some quick replies are one of the six things to try, and one of those brings a photo along. */
const scenarioOf = (text: string) => SCENARIO_ORDER.find((id) => SCENARIOS[id].text === text);

/** Three dots. They remember how bright each one was when they had to go. */
function Dots({ gap, glow }: { gap: Gap; glow: RefObject<number[]> }) {
  const pill = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = pill.current;
    return () => {
      if (el) glow.current = [...el.children].map((dot) => Number(getComputedStyle(dot).opacity));
    };
  }, [glow]);
  return (
    <div className="phone-row" data-row={TYPING} data-gap={gap}>
      <div ref={pill} className="phone-dots" data-testid="typing" role="img" aria-label={`${SITE.name} is typing`}>
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}

type ThreadProps = {
  surface: Surface;
  /** On screen, so changes should be seen happening rather than just be there. */
  live: boolean;
  /** Too small to use directly: tapping it opens the thread full size. */
  glance: boolean;
  screen: Screen;
  /** The message whose reactions are open. */
  held: string | null;
  onHold: (id: string) => void;
  onAway: (away: boolean) => void;
};

export function Thread({ surface, live, glance, screen, held, onHold, onAway }: ThreadProps) {
  const messages = useSim((s) => s.world.messages);
  const offers = useSim((s) => s.world.offers);
  const opening = useSim((s) => s.world.turn === 0);
  const now = useSim((s) => s.world.now);
  const ready = useSim((s) => s.ready);
  const typing = useSim((s) => s.typing);
  const launch = useSim((s) => s.launch);
  const focus = useSim((s) => s.focus);

  const scroller = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const glow = useRef<number[]>([]);
  /** What was on screen after the last change. */
  const shown = useRef<{ ids: Set<string>; ready: boolean; typing: boolean } | null>(null);
  const flights = useRef(new Set<() => void>());

  const [offeredFirst] = useState(offers);
  const placed = useMemo(() => place(messages), [messages]);
  const last = messages.at(-1);
  const stops = useMemo(() => messages.filter((m) => m.kind !== "marker").map((m) => m.id), [messages]);
  const [stop, setStop] = useState<string | null>(null);
  const current = stop && stops.includes(stop) ? stop : stops.at(-1);

  const handlers = useRef({ onHold, onAway });
  useLayoutEffect(() => {
    handlers.current = { onHold, onAway };
  });

  useLayoutEffect(() => {
    const inFlight = flights.current;
    const stage = new Stage(
      scroller.current!,
      list.current!,
      screen.lift,
      (away) => handlers.current.onAway(away),
    );
    screen.attach(scroller.current!.closest<HTMLElement>(".phone-app"), stage);
    const deafen = stage.listen();
    const ungesture = listenForGestures(scroller.current!, stage, (id) => handlers.current.onHold(id));
    return () => {
      for (const abandon of inFlight) abandon();
      inFlight.clear();
      ungesture();
      deafen();
      screen.attach(null, null);
      shown.current = null;
    };
  }, [screen]);

  // Runs after every change to the conversation, before it is painted.
  useLayoutEffect(() => {
    const { stage } = screen;
    if (!stage) return;
    const was = shown.current;
    const ids = new Set(messages.map((m) => m.id));
    shown.current = { ids, ready, typing };

    const flown = launch && messages.find((m) => m.id === launch.messageId);
    // A thread that opens because something was sent to it has everything but that already.
    const fresh = was
      ? messages.filter((m) => !was.ids.has(m.id))
      : messages.filter((m) => flown && m.turn === flown.turn && m.from === "me" && m.kind !== "marker");
    const same = was ? was.ready === ready && [...was.ids].every((id) => ids.has(id)) : fresh.length > 0;
    const animate = live && same;

    const arrivals = new Map<string, Arrival>();
    let dots = was?.typing && !typing;
    const depart = (m: Message): Arrival => ({
      start(row) {
        const shape = row.querySelector<HTMLElement>("[data-shape]");
        const from: Origin | null = flown && m.turn === flown.turn ? launch.from : screen.words();
        if (!shape || !from) return pop(row);
        const landed = () => {
          flights.current.delete(abandon);
          stage.thud(m.id, 46);
          if (m.id === launch?.messageId) sim().clearLaunch();
        };
        const abandon =
          m.kind === "photo" ? flyPhoto(stage, shape, from, landed) : flyText(stage, shape, from, flown ? "tint" : "draft", landed);
        flights.current.add(abandon);
      },
    });
    for (const m of animate ? fresh : []) {
      if (m.kind === "marker") arrivals.set(m.id, { start: fade });
      else if (m.from === "me") arrivals.set(m.id, depart(m));
      else if (dots) {
        arrivals.set(m.id, { replaces: TYPING, start: (row) => outOfDots(stage, row, glow.current) });
        dots = false;
      } else arrivals.set(m.id, { start: pop });
    }
    stage.commit({ animate, arrivals, follow: fresh.some((m) => m.from === "me") });
    if (live && launch && !arrivals.has(launch.messageId)) sim().clearLaunch();
  }, [messages, offers, typing, ready, launch, live, screen]);

  useEffect(() => {
    if (!live || focus?.on !== "message") return;
    const row = list.current?.querySelector<HTMLElement>(`[data-message-id="${CSS.escape(focus.id)}"]`);
    sim().clearFocus();
    if (!row) return;
    screen.stage?.reveal(row);
    row.dataset.lit = "";
    row.addEventListener("animationend", () => delete row.dataset.lit, { once: true });
  }, [focus, live, screen]);

  const move = (e: KeyboardEvent<HTMLDivElement>) => {
    const row = e.target as HTMLElement;
    const at = stops.indexOf(row.dataset.messageId ?? "");
    if (at < 0) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onHold(stops[at]);
      return;
    }
    const to = { ArrowUp: at - 1, ArrowDown: at + 1, Home: 0, End: stops.length - 1 }[e.key];
    if (to === undefined || !stops[to]) return;
    e.preventDefault();
    const next = list.current?.querySelector<HTMLElement>(`[data-message-id="${CSS.escape(stops[to])}"]`);
    if (!next) return;
    next.focus({ preventScroll: true });
    screen.stage?.reveal(next);
  };

  const dotsGap: Gap = !last ? "first" : last.kind === "marker" ? "after-marker" : last.from === "pilot" ? "same" : "other";

  return (
    <div ref={scroller} className="phone-scroller">
      <div
        ref={list}
        className="phone-list"
        role="log"
        aria-label={`Messages with ${SITE.name}`}
        // New messages are read out by a region of their own, once, whichever thread is open.
        aria-live="off"
        onKeyDown={move}
        onFocus={(e) => {
          const id = (e.target as HTMLElement).dataset.messageId;
          if (id) setStop(id);
        }}
      >
        {placed.map((p) => (
          <PlacedRow key={p.message.id} placed={p} now={now} current={!glance && p.message.id === current} lifted={p.message.id === held} glance={glance} />
        ))}
        {typing && <Dots gap={dotsGap} glow={glow} />}
        {offers.length > 0 && (
          <Offers
            key={offers.join("\n")}
            options={offers}
            opening={opening && surface === "phone"}
            still={offers === offeredFirst}
            screen={screen}
            onPick={(text, el) => {
              const scenario = scenarioOf(text);
              if (glance) textFromPage(text, { el, scenario });
              else sim().send(text, { from: originOf(el), scenario });
            }}
          />
        )}
      </div>
    </div>
  );
}
