"use client";

import { memo, useEffect, useImperativeHandle, useLayoutEffect, useRef, type PointerEvent, type Ref, type RefObject } from "react";
import { Delete, Mic, Return, Shift, ShiftOn, Smiley } from "./glyphs";
import { accept, suggest } from "./suggest";

/** How tall it stands, and how far up it carries the composer. */
export const KEYBOARD = 338;
export const LIFT = 332;

type Layer = "letters" | "numbers" | "symbols";

const ROWS: Record<Layer, [string, string, string]> = {
  letters: ["qwertyuiop", "asdfghjkl", "zxcvbnm"],
  numbers: ["1234567890", "-/:;()$&@\"", ".,?!'"],
  symbols: ["[]{}#%^*+=", "_\\|~<>€£¥•", ".,?!'"],
};
const LAYERS = Object.keys(ROWS) as Layer[];

const TOP = 57;
const PITCH = 55;
const KEY = 33;
const STEP = 39.3;

/** Where each key sits, in points, the way the real one is measured. */
function lay(layer: Layer, row: number): { char: string; left: number; width: number }[] {
  const chars = [...ROWS[layer][row]];
  if (row < 2) {
    const start = chars.length === 10 ? 7.5 : 27.1;
    return chars.map((char, i) => ({ char, left: start + i * STEP, width: KEY }));
  }
  const width = (335.1 - 66.3 - (chars.length - 1) * (STEP - KEY)) / chars.length;
  return chars.map((char, i) => ({ char, left: 66.3 + i * (width + STEP - KEY), width }));
}

const layerOf = (char: string) => LAYERS.find((layer) => ROWS[layer].some((row) => row.includes(char)));

const HEAD = 62;
/** The letter you're pressing, held up where your thumb doesn't cover it. */
function balloon(nudge: number) {
  const l = 14.5;
  const r = l + KEY;
  const a = nudge;
  const b = HEAD + nudge;
  return (
    `M${a + 14} 0H${b - 14}a14 14 0 0 1 14 14V37C${b} 46 ${r + 6} 47 ${r + 2.5} 54C${r + 0.6} 58 ${r} 60 ${r} 65V95.5` +
    `a8.5 8.5 0 0 1-8.5 8.5H${l + 8.5}a8.5 8.5 0 0 1-8.5-8.5V65C${l} 60 ${l - 0.6} 58 ${l - 2.5} 54C${l - 6} 47 ${a} 46 ${a} 37V14a14 14 0 0 1 14-14Z`
  );
}

/** Lights keys from outside: the visitor's own keyboard, or the page typing by itself. */
export class Keys {
  private release: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly root: HTMLElement) {}

  show(layer: Layer) {
    this.root.dataset.layer = layer;
  }

  /** Capital letters on the keys. */
  shift(on: boolean) {
    this.root.dataset.shift = String(on);
  }

  press(key: string) {
    const name = key === "’" || key === "‘" ? "'" : key.toLowerCase();
    if (name.length === 1 && name !== " ") {
      const layer = layerOf(name);
      if (!layer) return;
      const now = this.root.dataset.layer as Layer;
      if (!ROWS[now].some((row) => row.includes(name))) this.show(layer);
    }
    const layer = this.root.dataset.layer;
    const el =
      this.root.querySelector<HTMLElement>(`[data-keys="${layer}"] [data-key="${CSS.escape(name)}"]`) ??
      this.root.querySelector<HTMLElement>(`[data-key="${CSS.escape(name)}"]`);
    if (el) this.light(el);
  }

  /** As if by a quick thumb. */
  tap(key: string) {
    this.press(key);
    this.release = setTimeout(() => this.lift(), 96);
  }

  light(el: HTMLElement) {
    this.lift();
    el.dataset.lit = "";
    const label = el.dataset.letter;
    const float = this.root.querySelector<HTMLElement>(".phone-balloon");
    if (!label || !float) return;
    const left = el.offsetLeft - 14.5;
    // Q and P would run off the screen, so theirs lean inward.
    const nudge = Math.max(0, 1.5 - left) - Math.max(0, left + HEAD - 400.5);
    float.querySelector("path")?.setAttribute("d", balloon(nudge));
    const text = float.querySelector("b");
    if (text) {
      text.textContent = label;
      text.style.transform = `translateX(${nudge}px)`;
    }
    float.style.transform = `translate(${left}px, ${el.offsetTop - 62}px)`;
    float.dataset.on = "";
  }

  lift() {
    clearTimeout(this.release);
    for (const el of this.root.querySelectorAll<HTMLElement>("[data-lit]")) delete el.dataset.lit;
    delete this.root.querySelector<HTMLElement>(".phone-balloon")?.dataset.on;
  }
}

const Plate = memo(function Plate({ layer }: { layer: Layer }) {
  return (
    <div className="phone-keys" data-keys={layer}>
      {[0, 1, 2].map((row) =>
        lay(layer, row).map(({ char, left, width }) => (
          <span
            key={char}
            className="phone-cap"
            data-key={char}
            data-letter={layer === "letters" || row < 2 ? char : undefined}
            style={{ left, top: TOP + row * PITCH, width }}
          >
            {char}
          </span>
        )),
      )}
      <span className="phone-cap" data-key={layer === "letters" ? "shift" : "layer"} data-small={layer !== "letters" || undefined} style={{ left: 6.7, top: TOP + 2 * PITCH, width: 44.6 }}>
        {layer === "letters" ? (
          <>
            <Shift scale={1.13} />
            <ShiftOn scale={1.13} />
          </>
        ) : layer === "numbers" ? (
          "#+="
        ) : (
          "123"
        )}
      </span>
      <span className="phone-cap" data-key="plate" data-small="" style={{ left: 6.5, top: TOP + 3 * PITCH, width: 92.6 }}>
        {layer === "letters" ? "123" : "ABC"}
      </span>
    </div>
  );
});

type KeyboardProps = {
  draft: string;
  area: RefObject<HTMLTextAreaElement | null>;
  /** The panel itself, which rides up and down with the composer. */
  panel: RefObject<HTMLDivElement | null>;
  ref: Ref<Keys>;
};

/**
 * The iOS 26 keyboard, for people who have a real one. It shows what they (or
 * the opening demo) are typing, and it works if you click it. Screen readers
 * never hear about it: the text field is all they need.
 */
export function Keyboard({ draft, area, panel, ref }: KeyboardProps) {
  const keys = useRef<Keys | null>(null);
  const repeat = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  useImperativeHandle(ref, () => (keys.current = new Keys(panel.current!)), [panel]);

  // A capital to start with, and after a full stop.
  useLayoutEffect(() => {
    keys.current?.shift(/(?:^|[.?!]\s|\n)$/.test(draft));
  }, [draft]);

  useEffect(
    () => () => {
      keys.current?.lift();
      clearInterval(repeat.current);
    },
    [],
  );

  /** Goes through the field itself, so undo, the caret and React all see an ordinary edit. */
  const edit = (change: (el: HTMLTextAreaElement) => void) => {
    const el = area.current;
    if (!el) return;
    if (document.activeElement !== el) {
      el.focus({ preventScroll: true });
      el.setSelectionRange(el.value.length, el.value.length);
    }
    change(el);
    el.dispatchEvent(new InputEvent("input", { bubbles: true }));
  };
  const type = (text: string) => edit((el) => el.setRangeText(text, el.selectionStart, el.selectionEnd, "end"));
  const erase = () =>
    edit((el) => {
      const { selectionStart: from, selectionEnd: to } = el;
      if (from !== to) el.setRangeText("", from, to, "end");
      else if (from > 0) {
        const last = [...new Intl.Segmenter("en", { granularity: "grapheme" }).segment(el.value.slice(0, from))].at(-1)!;
        el.setRangeText("", last.index, from, "end");
      }
    });

  const act = (key: string) => {
    const board = panel.current!;
    const layer = board.dataset.layer as Layer;
    if (key === "backspace") return;
    if (key === "shift") keys.current?.shift(board.dataset.shift !== "true");
    else if (key === "plate") keys.current?.show(layer === "letters" ? "numbers" : "letters");
    else if (key === "layer") keys.current?.show(layer === "numbers" ? "symbols" : "numbers");
    else if (key === "enter") type("\n");
    else if (key === " ") {
      type(" ");
      keys.current?.show("letters");
    } else type(board.dataset.shift === "true" && layer === "letters" ? key.toUpperCase() : key === "'" ? "’" : key);
  };

  const down = (e: PointerEvent<HTMLDivElement>) => {
    // The field keeps the focus, whatever is pressed.
    e.preventDefault();
    const key = (e.target as Element).closest<HTMLElement>("[data-key]");
    if (!key || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    keys.current?.light(key);
    if (key.dataset.key !== "backspace") return;
    erase();
    const from = Date.now();
    repeat.current = setInterval(() => {
      if (Date.now() - from > 420) erase();
    }, 90);
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    clearInterval(repeat.current);
    const lit = e.currentTarget.querySelector<HTMLElement>("[data-lit]");
    keys.current?.lift();
    if (lit && e.type === "pointerup") act(lit.dataset.key!);
  };
  /** Slide off a letter and onto the one you meant. */
  const slide = (e: PointerEvent<HTMLDivElement>) => {
    const lit = e.currentTarget.querySelector<HTMLElement>("[data-lit]");
    if (!lit?.dataset.letter) return;
    const over = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-letter]");
    if (over && over !== lit && e.currentTarget.contains(over)) keys.current?.light(over);
  };

  return (
    <div
      ref={panel}
      className="phone-keyboard"
      data-layer="letters"
      aria-hidden="true"
      onPointerDown={down}
      onPointerMove={slide}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <div className="phone-suggestions">
        {suggest(draft).map((word) => (
          <span key={word} onPointerUp={() => edit((el) => el.setRangeText(accept(el.value, word), 0, el.value.length, "end"))}>
            {word}
          </span>
        ))}
      </div>
      {LAYERS.map((layer) => (
        <Plate key={layer} layer={layer} />
      ))}
      <span className="phone-cap" data-key="backspace" style={{ right: 6.7, top: TOP + 2 * PITCH, width: 45 }}>
        <Delete />
      </span>
      <span className="phone-cap" data-key=" " style={{ left: 104.9, top: TOP + 3 * PITCH, width: 191.4 }} />
      <span className="phone-cap" data-key="enter" style={{ right: 6.9, top: TOP + 3 * PITCH, width: 93 }}>
        <Return />
      </span>
      <Smiley className="phone-keyboard-emoji" />
      <Mic className="phone-keyboard-mic" scale={1.25} />
      <span className="phone-balloon">
        <svg viewBox="-20 0 102 106" width="102" height="106">
          <path d={balloon(0)} />
        </svg>
        <b />
      </span>
    </div>
  );
}
