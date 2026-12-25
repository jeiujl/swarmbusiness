import { BUBBLE } from "@/lib/bubble";
import { isEmojiOnly } from "@/lib/sim/text";
import { cardHeight } from "./cards";
import { clamp } from "./ease";
import { PALETTE } from "./palette";
import { balance, wrap, type Pen, type Type } from "./pen";
import type { Item, Scene } from "./scene";

/*
 * The poster is one sentence with the conversation in the middle of it: how many
 * texts it took, the thread, then what came of it. This decides how big each part
 * can be. Outside sizes are in pixels of the finished picture, the thread's own in
 * points, as on a phone.
 */

export type Format = "story" | "square" | "link";

type Sizes = { w: number; h: number; margin: number };

export const FORMATS: Record<Format, Sizes> = {
  story: { w: 1080, h: 1920, margin: 84 },
  square: { w: 1080, h: 1080, margin: 72 },
  link: { w: 1200, h: 630, margin: 60 },
};

/** How large the thread may be drawn: too small to read, comfortable, and as large as still looks like a phone. */
const SCALE: Record<Format, { least: number; good: number; most: number }> = {
  story: { least: 2, good: 2.45, most: 3.5 },
  square: { least: 1.72, good: 2, most: 3 },
  link: { least: 1.5, good: 1.85, most: 2.5 },
};

/** The serif's sizes to try, largest first, and the smallest that still stops a thumb. */
const TYPE: Record<Format, { sizes: number[]; bold: number }> = {
  story: { sizes: [204, 188, 172, 158, 146, 134, 122], bold: 158 },
  square: { sizes: [132, 122, 112, 104, 96, 88], bold: 96 },
  link: { sizes: [116, 106, 96, 88, 80, 72], bold: 88 },
};

export type Block = { lines: string[]; x: number; /** Baseline of the first line. */ y: number; type: Type; row: number };

export type Row = {
  item: Item;
  /** Points. Cards change height as they go, so this is how tall it ends up. */
  h: number;
  w: number;
  lines: string[];
  gap: number;
};

export type Poster = Sizes & {
  format: Format;
  head: Block | null;
  tail: Block | null;
  thread: { x: number; y: number; scale: number; width: number };
  rows: Row[];
  foot: { x: number; y: number; size: number };
  /** Whether everything is as big as a poster should be. It still fits when it isn't, only smaller. */
  bold: boolean;
};

export const TEXT: Type = { face: "regular", size: BUBBLE.fontSize, track: BUBBLE.tracking };
export const EMOJI: Type = { face: "regular", size: 46 };
export const NOTE: Type = { face: "regular", size: 13, track: -0.08 };
export const PHOTO = { receipt: { w: 132, h: 176 }, doorstep: { w: 206, h: 154 } };

/** Cap height and line spacing of the serif, in ems. */
export const CAP = 0.7;
const ROW = 0.98;

const serif = (size: number): Type => ({ face: "serif", size, track: size * -0.012 });

/** Messages at a given thread width, stacked with the gaps Messages uses. */
export function stack(pen: Pen, scene: Scene, width: number): Row[] {
  const bubble = Math.min(width * 0.8, 402 * BUBBLE.maxWidth);
  const card = Math.min(width, 304);
  return scene.items.map((item, i) => {
    const { body } = item;
    const last = scene.items[i - 1];
    const quiet = body.kind === "note" || last?.body.kind === "note";
    const gap = !last ? 0 : quiet ? 12 : last.from !== item.from ? BUBBLE.gapOther : body.kind === "text" && last.body.kind === "text" ? BUBBLE.gapSame : 7;
    switch (body.kind) {
      case "text": {
        if (isEmojiOnly(body.text)) return { item, gap, lines: [body.text], w: pen.measure(body.text, EMOJI), h: 54 };
        const lines = wrap(pen, body.text, TEXT, bubble - 2 * BUBBLE.padX);
        const w = Math.max(...lines.map((l) => pen.measure(l, TEXT))) + 2 * BUBBLE.padX;
        return { item, gap, lines, w: Math.max(w, 2 * BUBBLE.radius), h: lines.length * BUBBLE.lineHeight + 2 * BUBBLE.padY };
      }
      case "note": {
        const lines = wrap(pen, body.text, NOTE, width * 0.8);
        return { item, gap, lines, w: width, h: lines.length * 18 };
      }
      case "photo":
        return { item, gap, lines: [], ...PHOTO[body.photo] };
      case "card":
        return { item, gap, lines: [], w: card, h: cardHeight(pen, PALETTE.light, body.states[body.states.length - 1].card, card, scene.now) };
    }
  });
}

/** Points from the top of the first message to the bottom of the last, tail included. */
export function tall(rows: Row[]): number {
  const sum = rows.reduce((total, r) => total + r.gap + r.h, 0);
  return rows.at(-1)?.item.body.kind === "text" ? sum + BUBBLE.tailDrop - 2 : sum;
}

/** The largest the thread can be in this space, or null when it doesn't fit at all. */
function fitThread(pen: Pen, scene: Scene, format: Format, w: number, h: number): { scale: number; rows: Row[] } | null {
  const { least, most } = SCALE[format];
  const at = (scale: number) => {
    const rows = stack(pen, scene, w / scale);
    return tall(rows) * scale <= h ? { scale, rows } : null;
  };
  let best = at(least);
  if (!best) return null;
  let [low, high] = [least, most];
  const top = at(most);
  if (top) return top;
  while (high - low > 0.02) {
    const middle = (low + high) / 2;
    const found = at(middle);
    if (found) [best, low] = [found, middle];
    else high = middle;
  }
  return best;
}

/** The two halves of a sentence, where a speaker would pause: "Dinner for four," and "booked." */
function pause(text: string): string[] | null {
  const parts = text.split(", ");
  return parts.length === 2 ? [`${parts[0]},`, parts[1]] : null;
}

/** Breaks the closing sentence at its pause if both halves have room, and evenly if not. */
function phrase(pen: Pen, text: string, type: Type, width: number): string[] {
  const lines = balance(pen, text, type, width);
  const parts = pause(text);
  return lines.length === 2 && parts?.every((p) => pen.measure(p, type) <= width) ? parts : lines;
}

/** The sizes worth trying for this line, largest first. */
function sizesFor(pen: Pen, head: string, tail: string, format: Format, width: number): number[] {
  const { sizes, bold } = TYPE[format];
  // Cutting a word in half is worse than setting it smaller.
  const words = `${head} ${tail}`.split(" ");
  const whole = sizes.filter((px) => words.every((word) => pen.measure(word, serif(px)) <= width));
  if (!whole.length) return sizes.slice(-1);
  // A sentence with a pause is worth a slightly smaller size that can break there.
  const parts = pause(tail);
  const keeps = whole.filter((px) => parts?.every((p) => pen.measure(p, serif(px)) <= width));
  return keeps.some((px) => px >= bold) ? keeps : whole;
}

const height = (lines: string[], size: number) => (lines.length ? CAP * size + (lines.length - 1) * ROW * size : 0);

/** Head above, tail below. */
function stacked(pen: Pen, scene: Scene, format: "story" | "square"): Poster | null {
  const size = FORMATS[format];
  const { w, margin } = size;
  const story = format === "story";
  // Stories put their own controls over the top and bottom eighth, so nothing that matters goes there.
  const top = story ? 238 : 70;
  const foot = { x: margin, y: story ? 1592 : 948, size: story ? 88 : 64 };
  const gap = story ? 72 : 46;
  const last = foot.y - (story ? 104 : 58);
  const wide = w - 2 * margin;
  const headText = scene.head.at(-1)?.text ?? "";
  const tailText = scene.tail.text;

  let best: Poster | null = null;
  for (const px of sizesFor(pen, headText, tailText, format, wide)) {
    const type = serif(px);
    const headLines = headText ? balance(pen, headText, type, wide) : [];
    const tailLines = tailText ? phrase(pen, tailText, type, wide) : [];
    const [a, b] = [height(headLines, px), height(tailLines, px)];
    const from = top + (a ? a + gap : 0);
    const to = last - (b ? b + gap : 0);
    const found = fitThread(pen, scene, format, wide, to - from);
    if (!found) continue;
    const spare = to - from - tall(found.rows) * found.scale;
    const good = found.scale >= SCALE[format].good && headLines.length + tailLines.length <= 3;
    // The largest type that leaves the thread comfortable. Failing that, the smallest, for the thread's sake.
    best = {
      ...size,
      format,
      head: a ? { lines: headLines, x: margin, y: top + CAP * px, type, row: ROW * px } : null,
      tail: b ? { lines: tailLines, x: margin, y: last - b + CAP * px, type, row: ROW * px } : null,
      thread: { x: margin, y: from + spare / 2, scale: found.scale, width: wide / found.scale },
      rows: found.rows,
      foot,
      bold: good && px >= TYPE[format].bold,
    };
    if (good) break;
  }
  return best;
}

/** The sentence on the left, the thread on the right. */
function sideways(pen: Pen, scene: Scene): Poster | null {
  const size = FORMATS.link;
  const { w, h, margin } = size;
  const foot = { x: margin, y: h - margin - 64, size: 64 };
  const head = scene.head.at(-1)?.text ?? "";
  const tail = scene.tail.text;
  const words = head || tail ? 520 : 330;
  const left = margin + words + 40;
  const wide = w - margin - left;
  const found = fitThread(pen, scene, "link", wide, h - 2 * margin + 16);
  if (!found) return null;
  const room = foot.y - 44 - margin;
  const sizes = sizesFor(pen, head, tail, "link", words);
  for (const px of sizes) {
    const type = serif(px);
    const headLines = head ? balance(pen, head, type, words) : [];
    const tailLines = tail ? phrase(pen, tail, type, words) : [];
    const all = [...headLines, ...tailLines];
    if (height(all, px) > room && px !== sizes.at(-1)) continue;
    const y = margin + CAP * px;
    return {
      ...size,
      format: "link",
      head: headLines.length ? { lines: headLines, x: margin, y, type, row: ROW * px } : null,
      tail: tailLines.length ? { lines: tailLines, x: margin, y: y + headLines.length * ROW * px, type, row: ROW * px } : null,
      thread: { x: left, y: (h - tall(found.rows) * found.scale) / 2, scale: found.scale, width: wide / found.scale },
      rows: found.rows,
      foot,
      bold: found.scale >= SCALE.link.good && px >= TYPE.link.bold,
    };
  }
  return null;
}

/** Lays the scene out, or returns null when it's too much for this format. */
export const compose = (pen: Pen, scene: Scene, format: Format): Poster | null => (format === "link" ? sideways(pen, scene) : stacked(pen, scene, format));

/** How far the camera starts in on the opening text, which makes a cover out of the first frame. */
export function closeUp(poster: Poster): number {
  const first = poster.rows[0];
  if (!first) return 1;
  const { scale } = poster.thread;
  return clamp(Math.min((poster.w - 2 * poster.margin) / (first.w * scale), (poster.h * 0.42) / (first.h * scale)), 1, 2.4);
}
