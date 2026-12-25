import { BUBBLE, bubblePath } from "@/lib/bubble";
import { isEmojiOnly } from "@/lib/sim/text";
import type { PhotoId } from "@/lib/sim/types";
import { cardHeight, drawCard } from "./cards";
import { clamp, lerp, ramp, springAt } from "./ease";
import { closeUp, compose, EMOJI, FORMATS, NOTE, TEXT, type Block, type Format, type Poster, type Row } from "./layout";
import { pilotMark } from "./mark";
import { mix, PALETTE, type Palette, type PosterTheme } from "./palette";
import { box, canvasPen, dot, down, type Ctx, type Families, type Pen, type Type } from "./pen";
import { develop } from "./photos";
import type { Scene } from "./scene";
import { baseline, CORNER } from "./sheet";
import { tapback } from "./tapbacks";

/*
 * Draws the poster at any moment of the clip. A pure function of its arguments,
 * so the preview, the still and the frames handed to the encoder can't differ.
 */

/** When the camera pulls back from the opening message. */
const PULL = 0.62;

/* ----------------------------------------------------------------- thread */

/** The blue runs down the screen in Messages: lighter at the top of the thread, deeper at the bottom. */
const blueAt = (colors: Palette, share: number) => mix(colors.blueTop, colors.blueBottom, 0.42 + 0.58 * clamp(share));

/** Three dots taking turns, in the bubble the reply will grow out of. */
const PILL = { w: 59, h: 40 };

function dots(pen: Pen, colors: Palette, age: number) {
  for (let i = 0; i < 3; i++) {
    const wave = 0.5 + 0.5 * Math.sin(age * 5.2 - i * 0.95);
    pen.fill(dot(PILL.w / 2 + (i - 1) * 13.2, PILL.h / 2, 4.8), mix(colors.gray, colors.quiet, 0.34 + 0.44 * wave));
  }
}

function reaction(pen: Pen, colors: Palette, row: Row, x: number, t: number) {
  const mark = row.item.tapback;
  if (!mark) return;
  const mine = row.item.from === "me";
  const p = springAt(t - mark.at, "bouncy");
  pen.at({ x: mine ? x - 3 : x + row.w + 3, y: -5, scale: p }, () => {
    const face = mine ? colors.gray : colors.blueBottom;
    pen.fill(dot(0, 0, 17.5), colors.ground);
    pen.fill(dot(mine ? 12 : -12, 13, 6), colors.ground);
    pen.fill(dot(mine ? 11 : -11, 12, 4.2), face);
    pen.fill(dot(0, 0, 15.5), face);
    pen.at({ x: -8.8, y: -8.8, scale: 17.6 / 28 }, () => tapback(pen, mark.tapback));
  });
}

/** The picture runs on into the tail, as it does in Messages. */
function snapshot(pen: Pen, colors: Palette, id: PhotoId, w: number, h: number, side: "left" | "right", tail: boolean) {
  const frame = bubblePath(0, 0, w, h, { side, tail });
  const spill = 8;
  pen.fill(frame, colors.gray);
  pen.at({ clip: frame }, () => pen.photo(id, -spill, (-spill * h) / w, w + 2 * spill, h + (2 * spill * h) / w));
}

function drawRow(pen: Pen, colors: Palette, scene: Scene, poster: Poster, row: Row, y: number, t: number, tail: boolean) {
  const { item } = row;
  const { body } = item;
  const age = t - item.at;
  const { width } = poster.thread;
  const mine = item.from === "me";
  const x = mine ? width - row.w : 0;

  if (item.dots !== undefined && t >= item.dots && age < 0) {
    const p = springAt(t - item.dots, "snappy");
    pen.at({ x: 0, y: y + PILL.h, scale: 0.7 + 0.3 * p, alpha: clamp(p * 1.6) }, () => {
      pen.fill(box(0, -PILL.h, PILL.w, PILL.h, 20), colors.gray);
      pen.fill(dot(7.5, -3, 6), colors.gray);
      pen.fill(dot(0.5, 4.5, 3), colors.gray);
      pen.at({ y: -PILL.h }, () => dots(pen, colors, t - item.dots!));
    });
    return;
  }
  if (age < 0) return;

  if (body.kind === "note") {
    pen.at({ y, alpha: ramp(age, 0, 0.35) }, () =>
      row.lines.forEach((l, i) => pen.text(l, (width - pen.measure(l, NOTE)) / 2, i * 18 + baseline(13, 18), NOTE, colors.dim)),
    );
    return;
  }

  if (mine) {
    // Sent: a little under size, landing from its tail.
    const p = springAt(age, "bouncy");
    pen.at({ x: x + row.w, y: y + row.h, scale: 0.72 + 0.28 * p, alpha: clamp(age * 14) }, () => {
      pen.at({ x: -row.w, y: -row.h }, () => {
        if (body.kind === "photo") snapshot(pen, colors, body.photo, row.w, row.h, "right", tail);
        else if (body.kind === "text") {
          if (isEmojiOnly(body.text)) pen.text(body.text, 0, 43, EMOJI, colors.ink);
          else {
            const span = Math.max(1, poster.rows.reduce((sum, r) => sum + r.gap + r.h, 0));
            pen.fill(bubblePath(0, 0, row.w, row.h, { tail }), down(blueAt(colors, y / span), blueAt(colors, (y + row.h) / span), 0, row.h));
            row.lines.forEach((l, i) => pen.text(l, BUBBLE.padX, BUBBLE.padY + i * BUBBLE.lineHeight + baseline(17, 22), TEXT, colors.onBlue));
          }
        }
      });
    });
    pen.at({ y }, () => reaction(pen, colors, row, x, t));
    return;
  }

  // Replies grow out of the dots.
  const p = item.dots === undefined ? 1 : springAt(age, "snappy");
  const appear = item.dots === undefined ? 1 : ramp(age, 0.06, 0.26);
  pen.at({ y }, () => {
    if (body.kind === "card") {
      const [h, state] = cardAt(pen, colors, scene, poster, row, t);
      const shell = bubblePath(0, 0, lerp(PILL.w, row.w, p), lerp(PILL.h, h, p), { side: "left", tail, radius: CORNER });
      pen.fill(shell, colors.gray);
      const draw = () => drawCard({ pen, colors, shell, w: row.w, view: poster.thread.view, now: scene.now, ink: true, since: t - state.since }, state.card, state.was);
      if (p > 0.999) draw();
      else pen.at({ alpha: appear, clip: shell }, draw);
    } else if (body.kind === "photo") {
      pen.at({ x: row.w / 2, y: row.h / 2, scale: 0.8 + 0.2 * p, alpha: appear }, () =>
        pen.at({ x: -row.w / 2, y: -row.h / 2 }, () => snapshot(pen, colors, body.photo, row.w, row.h, "left", tail)),
      );
    } else {
      const [w, h] = [lerp(PILL.w, row.w, p), lerp(PILL.h, row.h, p)];
      const shell = bubblePath(0, 0, w, h, { side: "left", tail });
      pen.fill(shell, colors.gray);
      const words = () => row.lines.forEach((l, i) => pen.text(l, BUBBLE.padX, BUBBLE.padY + i * BUBBLE.lineHeight + baseline(17, 22), TEXT, colors.onGray));
      if (p > 0.999) words();
      else pen.at({ alpha: appear, clip: shell }, words);
    }
    reaction(pen, colors, row, x, t);
  });
}

type CardMoment = { card: Parameters<typeof drawCard>[1]; was: Parameters<typeof drawCard>[1]; since: number };

/** How tall a card is right now, and the state it's in. */
function cardAt(pen: Pen, colors: Palette, scene: Scene, poster: Poster, row: Row, t: number): [number, CardMoment] {
  const { body } = row.item;
  if (body.kind !== "card") throw new Error("Not a card");
  const { states } = body;
  let i = states.findLastIndex((s) => s.at <= t);
  if (i < 0) i = 0;
  const [is, was] = [states[i], states[Math.max(0, i - 1)]];
  const measure = (card: CardMoment["card"]) => cardHeight(pen, colors, card, { w: row.w, view: poster.thread.view }, scene.now);
  const since = i > 0 ? is.at : -Infinity;
  const h = i === states.length - 1 && t - is.at > 1.5 ? row.h : lerp(measure(was.card), measure(is.card), springAt(t - since));
  return [h, { card: is.card, was: was.card, since }];
}

function thread(pen: Pen, colors: Palette, scene: Scene, poster: Poster, t: number) {
  const { x, y, scale } = poster.thread;
  const { rows } = poster;
  const place = () => {
    let at = 0;
    rows.forEach((row, i) => {
      at += row.gap;
      // Messages makes room for a tapback when it lands.
      if (row.lift) at -= row.lift * (1 - springAt(t - (row.item.tapback?.at ?? 0)));
      const next = rows[i + 1];
      // The tail belongs to the last bubble of a run, so it moves on as each one lands.
      const followed = next && next.item.from === row.item.from && next.item.body.kind !== "note" && t >= next.item.at;
      drawRow(pen, colors, scene, poster, row, at, t, !followed);
      at += row.item.body.kind === "card" && t >= row.item.at ? cardAt(pen, colors, scene, poster, row, t)[0] : row.h;
    });
  };

  // It opens on the first message, close and in the middle, then steps back to make room for the rest.
  const back = springAt(t - PULL);
  const first = rows[0];
  if (!first || back > 0.9995) {
    pen.at({ x, y, scale }, place);
    return;
  }
  const zoom = lerp(closeUp(poster), 1, back);
  const mine = first.item.from === "me";
  const home = { x: x + (mine ? poster.thread.width - first.w / 2 : first.w / 2) * scale, y: y + (first.h / 2) * scale };
  const centre = { x: poster.w / 2, y: poster.format === "link" ? poster.h * 0.42 : poster.h * 0.46 };
  const focus = { x: lerp(centre.x, home.x, back), y: lerp(centre.y, home.y, back) };
  pen.at({ x: focus.x, y: focus.y, scale: zoom }, () => pen.at({ x: x - home.x, y: y - home.y, scale }, place));
}

/* --------------------------------------------------------------- sentence */

const COUNT = /^(\d+) text(s?)\.$/;

/** "1 text." turning into "2 texts.": the number rolls over and the rest makes room. */
function count(pen: Pen, colors: Palette, block: Block, was: string, is: string, p: number) {
  const { type } = block;
  const [a, b] = [COUNT.exec(was), COUNT.exec(is)];
  if (!a || !b || p >= 0.999) {
    pen.text(is, 0, 0, type, colors.ink);
    return;
  }
  const number = (text: string) => pen.measure(text, type);
  const start = lerp(number(a[1]), number(b[1]), p);
  const up = type.size * 0.62;
  pen.at({ clip: box(-type.size * 0.1, -type.size * 0.86, start + type.size * 0.2, type.size * 1.06) }, () => {
    pen.at({ y: -up * p, alpha: clamp(1 - p * 1.5) }, () => pen.text(a[1], 0, 0, type, colors.ink));
    pen.at({ y: up * (1 - p), alpha: clamp(p * 1.5 - 0.3) }, () => pen.text(b[1], 0, 0, type, colors.ink));
  });
  pen.text(" text", start, 0, type, colors.ink);
  const end = start + pen.measure(" text", type);
  const s = pen.measure("s", type);
  const [from, to] = [a[2] ? 1 : 0, b[2] ? 1 : 0];
  const many = lerp(from, to, p);
  pen.at({ alpha: many }, () => pen.text("s", end, 0, type, colors.ink));
  pen.text(".", end + s * many, 0, type, colors.ink);
}

function sentence(pen: Pen, colors: Palette, scene: Scene, poster: Poster, t: number) {
  const { head, tail } = poster;
  if (head) {
    const i = Math.max(0, scene.head.findLastIndex((h) => h.at <= t));
    const shown = scene.head[i];
    // It waits for the camera to step back.
    const p = springAt(t - PULL - 0.06);
    pen.at({ x: head.x, y: head.y + (1 - p) * head.type.size * 0.22, alpha: clamp(p * 1.3 - 0.2) }, () => {
      if (head.lines.length > 1) head.lines.forEach((l, n) => pen.text(l, 0, n * head.row, head.type, colors.ink));
      else count(pen, colors, head, scene.head[Math.max(0, i - 1)].text, shown.text, i ? springAt(t - shown.at) : 1);
    });
  }
  if (!tail) return;
  let word = 0;
  tail.lines.forEach((text, n) => {
    let x = tail.x;
    for (const piece of text.split(" ")) {
      const p = springAt(t - scene.tail.at - word++ * 0.07);
      pen.at({ x, y: tail.y + n * tail.row + (1 - p) * tail.type.size * 0.22, alpha: clamp(p * 1.3 - 0.2) }, () => pen.text(piece, 0, 0, tail.type, colors.ink));
      x += pen.measure(`${piece} `, tail.type);
    }
  });
}

/* ----------------------------------------------------------------- footer */

/** The longest invitation that fits in one line, down to just the link. */
function invitation(pen: Pen, scene: Scene, size: number, width: number): { text: string; type: Type } {
  const type = (px: number): Type => ({ face: "regular", size: px, track: px * -0.012 });
  const options = scene.sample
    ? [`Sample conversation. Try yours at ${scene.link}`, `A sample. Try yours at ${scene.link}`, `Sample. ${scene.link}`]
    : [`Try the demo at ${scene.link}`, scene.link];
  const fits = options.find((text) => pen.measure(text, type(size)) <= width);
  if (fits) return { text: fits, type: type(size) };
  const text = options[options.length - 1];
  return { text, type: type((size * width) / pen.measure(text, type(size))) };
}

function footer(pen: Pen, colors: Palette, scene: Scene, poster: Poster) {
  const { x, y, size } = poster.foot;
  const story = poster.format === "story";
  const left = x + size + (story ? 26 : 20);
  const right = poster.format === "link" ? poster.thread.x - 24 : poster.w - poster.margin;
  const name: Type = { face: "semibold", size: story ? 42 : 32, track: story ? -0.8 : -0.6 };
  const under = invitation(pen, scene, story ? 35 : 26, right - left);
  pen.at({ x, y }, () => pilotMark(pen, size));
  pen.text("TextPilot", left, y + size * 0.4, name, colors.ink);
  pen.text(under.text, left, y + size * 0.9, under.type, colors.dim);
}

/* ------------------------------------------------------------------ whole */

export function paint(pen: Pen, colors: Palette, scene: Scene, poster: Poster, time: number) {
  pen.fill(box(0, 0, poster.w, poster.h), colors.ground);
  sentence(pen, colors, scene, poster, time);
  footer(pen, colors, scene, poster);
  thread(pen, colors, scene, poster, time);
}

let families: Families | undefined;

/** The page's own fonts, under the names the build gave them. */
function pageFonts(): Families {
  if (families) return families;
  const style = getComputedStyle(document.documentElement);
  const named = (name: string, fallback: string) => [style.getPropertyValue(name).trim(), fallback].filter(Boolean).join(", ");
  families = { sans: named("--font-inter", "system-ui, sans-serif"), serif: named("--font-instrument", "Georgia, serif") };
  return families;
}

/** Resolves once the fonts can be drawn, and the photos in this scene, or after a few seconds without them. */
export async function ready(scene?: Scene): Promise<void> {
  const { sans, serif } = pageFonts();
  const fonts = [`400 40px ${sans}`, `600 40px ${sans}`, `400 40px ${serif}`].map((font) => document.fonts.load(font));
  const photos = (scene?.items ?? []).flatMap(({ body }) => (body.kind === "photo" ? [develop(body.photo)] : []));
  await Promise.race([Promise.allSettled([...fonts, ...photos]), new Promise((done) => setTimeout(done, 4000))]);
}

const pens = new WeakMap<Ctx, Pen>();
const layouts = new WeakMap<Scene, Partial<Record<Format, Poster | null>>>();

export function penFor(ctx: Ctx): Pen {
  let pen = pens.get(ctx);
  if (!pen) pens.set(ctx, (pen = canvasPen(ctx, pageFonts())));
  return pen;
}

/** Where everything goes, worked out once per scene and format. Null when it doesn't fit. */
export function posterFor(pen: Pen, scene: Scene, format: Format): Poster | null {
  let known = layouts.get(scene);
  if (!known) layouts.set(scene, (known = {}));
  let poster = known[format];
  if (poster === undefined) known[format] = poster = compose(pen, scene, format);
  return poster;
}

export type Shot = { scene: Scene; format: Format; theme: PosterTheme; time: number };

/** Draws one moment at the poster's own size, wherever the context has been moved to. */
export function draw(ctx: Ctx, { scene, format, theme, time }: Shot) {
  const pen = penFor(ctx);
  const colors = PALETTE[theme];
  const poster = posterFor(pen, scene, format);
  if (poster) paint(pen, colors, scene, poster, time);
  else pen.fill(box(0, 0, FORMATS[format].w, FORMATS[format].h), colors.ground);
}

/** The same, filling the canvas whatever size it is. */
export function render(ctx: Ctx, shot: Shot) {
  const { w, h } = FORMATS[shot.format];
  ctx.setTransform(ctx.canvas.width / w, 0, 0, ctx.canvas.height / h, 0, 0);
  draw(ctx, shot);
}
