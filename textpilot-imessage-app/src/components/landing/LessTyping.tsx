"use client";

import { animate, useMotionValue } from "motion/react";
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { DINNER, DINNER_DAYS } from "@/content/landing";
import { spell } from "@/lib/sim/kit";
import { isCalm } from "./calm";
import { hugged } from "./useHug";
import "./less.css";

const LAST = DINNER_DAYS.length - 1;

/** What is typed, what is known and how much typing that was, for each day. */
const SCENES = DINNER_DAYS.map((day, stop) => {
  const typed = DINNER.map((line) => line.on[stop]).filter((x) => x.side === "you");
  const known = DINNER.map((line) => line.on[stop]).filter((x) => x.side === "it");
  return { day, typed, known, count: typed.reduce((n, x) => n + x.text.length, 0) };
});

/** On its side, things are listed in the order it learned them. */
const learnedOn = (i: number) => DINNER[i].on.findIndex((x) => x.side === "it");
const LEARNED = DINNER.map((_, i) => i).sort((a, b) => learnedOn(a) - learnedOn(b) || a - b);

const texts = (n: number) => `${spell(n)} text${n === 1 ? "" : "s"}`;
const clamp = (n: number) => Math.min(1, Math.max(0, n));
/** Slow at both ends, so a stop feels like a place to rest. */
const ease = (n: number) => n * n * (3 - 2 * n);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** Half the width of the slider's thumb, which is as close to the ends as its middle can get. */
const REACH = 24;

type Size = { w: number; h: number };
type Box = Size & { x: number; y: number };

/**
 * The same dinner on three days. One number says where the slider is, and
 * everything on the stage is drawn from it: a text you no longer have to send
 * empties, crosses to the other side of the thread and fills with what it told
 * TextPilot. Nothing here renders while the slider moves.
 */
export function LessTyping({ children }: { children: ReactNode }) {
  const stage = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const figure = useRef<HTMLSpanElement>(null);
  const unit = useRef<HTMLSpanElement>(null);
  /** The stop it is on, or on its way to. */
  const [aim, setAim] = useState(0);
  const place = useMotionValue(0);

  useEffect(() => {
    const [root, rail, count, label] = [stage.current!, track.current!, figure.current!, unit.current!];
    const nothing = root.querySelector<HTMLElement>("[data-nothing]")!;
    const tail = root.querySelector<HTMLElement>("[data-tail-end]")!;
    const spoken = label.querySelector<HTMLElement>("[data-texts]")!;
    const lines = [...root.querySelectorAll<HTMLElement>("[data-line]")].map((shape) => ({
      shape,
      blue: shape.querySelector<HTMLElement>("[data-blue]")!,
      words: [...shape.querySelectorAll<HTMLElement>("[data-words]")],
    }));

    let boxes: Box[][] = [];
    let sizes: Size[][] = [];
    let most: Size[] = [];
    let radius = 0;
    /** How wide the count gets with three figures, and with two. */
    let [wide, narrow] = [0, 0];

    /** Where every bubble rests on every day: known things from the top left, typed ones up from the bottom right. */
    function measure() {
      const em = parseFloat(getComputedStyle(root).fontSize);
      const gap = em * 0.36;
      radius = em * 1.09;
      sizes = lines.map((line) => line.words.map((el) => ({ w: hugged(el), h: el.offsetHeight })));
      most = sizes.map((all) => ({ w: Math.max(...all.map((x) => x.w)), h: Math.max(...all.map((x) => x.h)) }));
      boxes = DINNER.map(() => []);
      for (let day = 0; day <= LAST; day++) {
        let top = 0;
        for (const i of LEARNED) {
          if (DINNER[i].on[day].side !== "it") continue;
          boxes[i][day] = { x: 0, y: top, ...sizes[i][day] };
          top += sizes[i][day].h + gap;
        }
        let bottom = root.clientHeight;
        for (let i = DINNER.length - 1; i >= 0; i--) {
          if (DINNER[i].on[day].side !== "you") continue;
          const { w, h } = sizes[i][day];
          boxes[i][day] = { x: root.clientWidth - w, y: bottom - h, w, h };
          bottom -= h + gap;
        }
      }
      lines.forEach(({ shape }, i) => {
        shape.style.width = `${most[i].w}px`;
        shape.style.height = `${most[i].h}px`;
      });
      count.style.width = "auto";
      [wide, narrow] = [SCENES[0].count, SCENES[LAST].count].map((n) => {
        count.textContent = String(n);
        return count.offsetWidth;
      });
      count.style.width = `${wide}px`;
      paint(place.get());
      root.dataset.live = "true";
    }

    function paint(p: number) {
      const day = Math.min(LAST - 1, Math.max(0, Math.floor(p)));
      const t = clamp(p - day);
      let crossed = 0;

      lines.forEach(({ shape, blue, words }, i) => {
        const was = DINNER[i].on[day];
        const is = DINNER[i].on[day + 1];
        const a = boxes[i][day];
        const b = boxes[i][day + 1];
        const crosses = was.side !== is.side;
        // They leave one after another, first said first gone.
        const wait = crosses ? crossed++ * 0.13 : 0.1;
        const k = ease(clamp((t - wait) / 0.72));
        const w = mix(a.w, b.w, k);
        const h = mix(a.h, b.h, k);
        const lift = crosses ? Math.sin(Math.PI * k) * 14 : 0;

        shape.style.transform = `translate3d(${mix(a.x, b.x, k)}px, ${mix(a.y, b.y, k) - lift}px, 0)`;
        shape.style.clipPath = `inset(0 ${most[i].w - w}px ${most[i].h - h}px 0 round ${radius}px)`;
        blue.style.opacity = String(crosses ? 1 - clamp((k - 0.3) / 0.45) : was.side === "you" ? 1 : 0);

        const same = was.text === is.text;
        words.forEach((el, on) => {
          const shown = same ? on === day : on === day ? 1 - clamp((k - 0.08) / 0.4) : on === day + 1 ? clamp((k - 0.52) / 0.4) : 0;
          el.style.opacity = String(Number(shown));
          el.style.transform = `translate3d(${(w - sizes[i][on].w) / 2}px, ${(h - sizes[i][on].h) / 2}px, 0)`;
        });
      });

      nothing.style.opacity = String(1 - clamp(p / 0.3));
      tail.style.opacity = String(1 - clamp((Math.abs(p - Math.round(p)) - 0.01) / 0.05));

      const n = Math.round(mix(SCENES[day].count, SCENES[day + 1].count, ease(t)));
      count.textContent = String(n);
      spoken.textContent = texts(SCENES[Math.round(p)].typed.length);
      // The words after the count close up once it has lost a figure, over the next few characters.
      label.style.transform = `translateX(${n > 99 ? 0 : mix(narrow - wide, 0, clamp((n - 70) / 29))}px)`;
      rail.style.setProperty("--at", String(p / LAST));
    }

    const unsubscribe = place.on("change", paint);
    const watcher = new ResizeObserver(measure);
    watcher.observe(root);
    // A font arriving changes how wide the words are, not how big the stage is.
    for (const { words } of lines) for (const el of words) watcher.observe(el);
    return () => {
      unsubscribe();
      watcher.disconnect();
    };
  }, [place]);

  const go = (to: number, seconds = 0.85) => {
    setAim(to);
    if (isCalm()) place.set(to);
    else animate(place, to, { type: "spring", visualDuration: seconds, bounce: 0 });
  };

  const under = (e: PointerEvent<HTMLDivElement>) => {
    const { left, width } = e.currentTarget.getBoundingClientRect();
    return clamp((e.clientX - left - REACH) / (width - REACH * 2)) * LAST;
  };
  /** Stays right behind the finger but never jumps: a tap on the far end still travels there. */
  const follow = (e: PointerEvent<HTMLDivElement>) => {
    const to = under(e);
    setAim(Math.round(to));
    if (isCalm()) place.set(Math.round(to));
    else animate(place, to, { type: "spring", visualDuration: 0.14, bounce: 0 });
  };
  const letGo = (e: PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.dataset.held === undefined) return;
    delete e.currentTarget.dataset.held;
    go(Math.round(under(e)), 0.45);
  };

  const scene = SCENES[aim];
  return (
    <div className="landing-less">
      <div>{children}</div>
      <ol className="sr-only">
        {SCENES.map(({ day, typed, known, count }) => (
          <li key={day}>
            Day {day}. You send {texts(typed.length)}, {count} characters: {typed.map((x) => `“${x.text}”`).join(", ")}.{" "}
            {known.length ? `It already knows ${known.map((x) => x.text).join("; ")}.` : "It knows nothing yet."}
          </li>
        ))}
      </ol>

      <div aria-hidden="true" className="landing-less-stage">
        <div className="landing-sides text-small text-ink-2">
          <p>What it knows</p>
          <p>What you type</p>
        </div>
        <div ref={stage} className="landing-stage">
          {/* Day 1 as plain layout. It holds the stage open, and it's what you see until the script has measured. */}
          <ul className="landing-stage-still">
            {DINNER.map((line) => (
              <li key={line.id}>
                <span className="landing-said landing-blue">{line.on[0].text}</span>
              </li>
            ))}
          </ul>
          <p data-nothing className="landing-nothing">
            Nothing yet
          </p>
          <span data-tail-end className="landing-tail" />
          <div className="landing-stage-live">
            {DINNER.map((line) => (
              <div key={line.id} data-line={line.id} className="landing-shape">
                <div data-blue className="landing-blue" />
                {line.on.map((said, day) => (
                  <span key={day} data-words data-side={said.side} className="landing-said">
                    {said.text}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="landing-gauge">
        <p aria-hidden="true" className="landing-count">
          <span ref={figure} className="font-display text-title">
            {SCENES[0].count}
          </span>
          <span ref={unit} className="text-body text-ink-2">
            characters,
            <br />
            in <span data-texts>{texts(SCENES[0].typed.length)}</span>
          </span>
        </p>
        <div className="landing-slider">
          <div
            ref={track}
            className="landing-track"
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              e.currentTarget.dataset.held = "";
              follow(e);
            }}
            onPointerMove={(e) => e.currentTarget.dataset.held !== undefined && follow(e)}
            onPointerUp={(e) => {
              letGo(e);
              // So the arrow keys carry on from here.
              input.current?.focus({ preventScroll: true });
            }}
            onPointerCancel={letGo}
          >
            <input
              ref={input}
              type="range"
              min={0}
              max={LAST}
              step={1}
              value={aim}
              onChange={(e) => go(Number(e.target.value))}
              aria-label="How long you’ve been texting it"
              aria-valuetext={`Day ${scene.day}. ${scene.count} characters, in ${texts(scene.typed.length)}.`}
            />
            <span className="landing-rail">
              <span />
            </span>
            <span className="landing-thumb" />
          </div>
          {/* The same three stops as the slider, for a finger. The slider already says all of it out loud. */}
          <div aria-hidden="true" className="landing-stops">
            {SCENES.map(({ day }, i) => (
              <button key={day} type="button" tabIndex={-1} data-on={i === aim} onClick={() => go(i)}>
                Day {day}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
