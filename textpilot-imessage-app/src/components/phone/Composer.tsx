"use client";

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { SITE } from "@/content/site";
import { BUBBLE } from "@/lib/bubble";
import { sim, useSim } from "@/lib/sim/store";
import { cn } from "@/lib/cn";
import { Down, Mic, Plus, Up } from "./glyphs";
import { Keyboard, KEYBOARD, LIFT, type Keys } from "./Keyboard";
import { useFinePointer } from "./media";
import type { Screen, Surface } from "./screen";
import { clamp } from "./spring";

/** Between the last message and the glass. */
const GAP = 11;
/** After this many lines the field scrolls instead of growing. */
const MOST_LINES = 6;
/** The keyboard stays up until the bubble has left the field. */
const LINGER = 420;

type ComposerProps = {
  surface: Surface;
  glance: boolean;
  screen: Screen;
  /** The visitor has scrolled up to read. */
  away: boolean;
  menuOpen: boolean;
  plus: RefObject<HTMLButtonElement | null>;
  onMenu: () => void;
  /** Someone wants to write, but this one is too small to write in. */
  onOpen: () => void;
};

/** The glass field at the bottom. The visitor and the page both type into the same draft. */
export function Composer({ surface, glance, screen, away, menuOpen, plus, onMenu, onOpen }: ComposerProps) {
  const draft = useSim((s) => s.draft);
  const ghost = useSim((s) => s.ghost);
  const fine = useFinePointer();
  const drawn = surface === "phone" && fine && !glance;
  const [up, setUp] = useState(false);
  const raised = drawn && up;

  const foot = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const words = useRef<HTMLSpanElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const keys = useRef<Keys | null>(null);
  const settled = useRef(false);
  /** Where the words were when they were last seen, in points from the bar's bottom left corner. */
  const seen = useRef<{ left: number; up: number; width: number; height: number } | null>(null);

  useLayoutEffect(() => {
    screen.setComposer({
      words() {
        const el = bar.current;
        const last = seen.current;
        if (!el || !last) return null;
        const box = el.getBoundingClientRect();
        const s = box.width / el.offsetWidth;
        return {
          x: box.left + (last.left - BUBBLE.padX) * s,
          y: box.bottom - (last.up + BUBBLE.padY) * s,
          width: (last.width + BUBBLE.padX * 2) * s,
          height: (last.height + BUBBLE.padY * 2) * s,
        };
      },
      lift(points) {
        if (foot.current) foot.current.style.transform = points ? `translate3d(0,${(-points).toFixed(2)}px,0)` : "";
        if (!board.current) return;
        board.current.style.transform = `translate3d(0,${(KEYBOARD * (1 - points / LIFT)).toFixed(2)}px,0)`;
        board.current.style.visibility = points > 0.5 ? "visible" : "hidden";
      },
    });
    return () => {
      screen.setComposer(null);
      settled.current = false;
    };
  }, [screen]);

  // The thread has already moved for this change, so the words it needed can go.
  useLayoutEffect(() => {
    const el = bar.current;
    const text = words.current;
    if (!el || !text) return;
    const measure = () => {
      const { app, stage } = screen;
      if (!app || !stage) return;
      stage.setInset(app.offsetHeight - el.offsetTop + GAP, raised ? LIFT : 0, settled.current);
      settled.current = true;
    };
    measure();
    if (draft.trim()) {
      const box = el.getBoundingClientRect();
      const t = text.getBoundingClientRect();
      const s = box.width / el.offsetWidth;
      // An inline box is as tall as its letters. A line is taller, with the letters in the middle.
      const lines = clamp(Math.round((t.height / s + 2) / BUBBLE.lineHeight), 1, MOST_LINES);
      const height = lines * BUBBLE.lineHeight;
      const top = lines < MOST_LINES ? (t.top + t.bottom) / 2 - (height * s) / 2 : box.top + (box.height - height * s) / 2;
      seen.current = { left: (t.left - box.left) / s, up: (box.bottom - top) / s, width: t.width / s, height };
    } else seen.current = null;
    const resized = new ResizeObserver(measure);
    resized.observe(el);
    // The space below it changes with the size of the screen.
    resized.observe(foot.current!);
    return () => resized.disconnect();
  }, [draft, raised, screen]);

  // The keyboard comes up for the page's own typing too, and goes down once something is sent.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = useSim.subscribe((s, was) => {
      if (s.ghost && !was.ghost) {
        clearTimeout(timer);
        setUp(true);
      } else if (s.ghost && s.draft.length > was.draft.length) keys.current?.tap(s.draft.at(-1)!);
      else if (was.ghost && !s.ghost && s.world.turn === was.world.turn) {
        // Interrupted. It stays only if the visitor is the one typing now.
        timer = setTimeout(() => setUp(document.activeElement === area.current), 60);
      } else if (s.world.turn > was.world.turn) timer = setTimeout(() => setUp(false), LINGER);
      else if (s.draft && !was.draft) clearTimeout(timer);
    });
    return () => {
      off();
      clearTimeout(timer);
    };
  }, []);

  const send = () => {
    if (draft.trim()) sim().send(draft);
  };

  const press = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter picks a candidate while an input method is composing. 229 is how Safari says so.
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === "Shift") keys.current?.shift(true);
    keys.current?.press(e.key);
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    } else if (e.key === "Escape" && surface === "phone") {
      e.stopPropagation();
      e.currentTarget.blur();
    }
  };

  const ready = draft.trim() !== "";

  return (
    <>
      <div ref={foot} className="phone-foot">
        <div className="phone-dissolve" data-edge="bottom" aria-hidden="true" />
        <div ref={bar} className="phone-bar" data-raised={raised}>
          <button
            ref={plus}
            type="button"
            className="phone-round phone-plus glass"
            aria-label="Things to try"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            inert={glance}
            onClick={onMenu}
          >
            <Plus />
          </button>
          <label className="phone-field glass">
            <span className="phone-mirror" aria-hidden="true">
              <span ref={words}>{draft}</span>
              {ghost && <i className="phone-caret" />}
            </span>
            <span className="phone-hint" data-on={draft === ""} aria-hidden="true">
              iMessage
            </span>
            <textarea
              ref={area}
              rows={1}
              value={draft}
              aria-label={`Text ${SITE.name}`}
              autoComplete="off"
              autoCapitalize="sentences"
              enterKeyHint="send"
              spellCheck={false}
              tabIndex={glance ? -1 : undefined}
              onChange={(e) => {
                sim().setDraft(e.target.value);
                setUp(true);
              }}
              onFocus={() => {
                if (glance) return onOpen();
                sim().interrupt();
                setUp(true);
              }}
              onPointerDown={() => setUp(true)}
              onBlur={() => {
                keys.current?.lift();
                setUp(false);
              }}
              onKeyDown={press}
              onKeyUp={(e) => {
                keys.current?.lift();
                if (e.key === "Shift") keys.current?.shift(false);
              }}
            />
            <Mic className={cn("phone-mic", ready && "phone-gone")} />
            <button type="button" className="phone-send" aria-label="Send" disabled={!ready} inert={glance} onPointerDown={(e) => e.preventDefault()} onClick={send}>
              <Up />
            </button>
          </label>
          <button type="button" className="phone-round phone-latest glass" aria-label="Latest message" data-on={away} inert={!away} onClick={() => screen.stage?.toLatest()}>
            <Down />
          </button>
        </div>
      </div>
      {drawn && <Keyboard ref={keys} draft={draft} area={area} panel={board} />}
    </>
  );
}
