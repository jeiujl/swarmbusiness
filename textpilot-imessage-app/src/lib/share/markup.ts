import { tableMeasure } from "./metrics";
import type { Face, Paint, Pen, Stop, Type } from "./pen";

/*
 * The other pen. The server has no canvas, so the link's preview image is
 * written down instead: every shape in one SVG, and each piece of text with the
 * place it goes. Text always ends up on top, which only matters mid-animation,
 * and this pen is for stills.
 */

export type Words = { text: string; x: number; /** Top of a line box as tall as the text's size. */ y: number; type: Type; color: string; alpha: number };

/** Distance from the top of a line box one em tall to the baseline, in ems. Follows from the font files in src/fonts. */
const BASELINE: Record<Face, number> = { regular: 0.864, semibold: 0.864, serif: 0.84 };

type Matrix = readonly [number, number, number, number, number, number];

const times = ([a, b, c, d, e, f]: Matrix, [g, h, i, j, k, l]: Matrix): Matrix => [
  a * g + c * h,
  b * g + d * h,
  a * i + c * j,
  b * i + d * j,
  a * k + c * l + e,
  b * k + d * l + f,
];

const round = (v: number) => Math.round(v * 1000) / 1000;
const split = (color: string) => [color.slice(0, 7), color.length > 7 ? parseInt(color.slice(7), 16) / 255 : 1] as const;
const matrix = (m: Matrix) => `matrix(${m.map(round).join(" ")})`;

export type Markup = Pen & {
  words: Words[];
  svg(width: number, height: number): string;
};

export function markupPen(): Markup {
  const words: Words[] = [];
  const shapes: string[] = [];
  const defs: string[] = [];
  let here: Matrix = [1, 0, 0, 1, 0, 0];
  let alpha = 1;
  let clip = "";

  const define = (tag: (id: string) => string) => {
    const id = `d${defs.length}`;
    defs.push(tag(id));
    return `url(#${id})`;
  };
  const stops = (list: readonly Stop[]) => list.map(([at, color, a = 1]) => `<stop offset="${round(at)}" stop-color="${color}"${a < 1 ? ` stop-opacity="${round(a)}"` : ""}/>`).join("");
  const blend = (paint: Exclude<Paint, string>) =>
    define((id) =>
      "around" in paint
        ? `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${round(paint.around[0])}" cy="${round(paint.around[1])}" r="${round(paint.reach)}">${stops(paint.stops)}</radialGradient>`
        : `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${round(paint.from[0])}" y1="${round(paint.from[1])}" x2="${round(paint.to[0])}" y2="${round(paint.to[1])}">${stops(paint.stops)}</linearGradient>`,
    );
  /** Not every SVG reader knows eight-digit colours, so the last two are written out. */
  const solid = (what: "fill" | "stroke", color: string) => {
    const [ink, a] = split(color);
    return `${what}="${ink}"${a < 1 ? ` ${what}-opacity="${round(a)}"` : ""}`;
  };
  const put = (path: string, attributes: string) => {
    const drawn = `<path d="${path}" transform="${matrix(here)}" ${attributes}${alpha < 1 ? ` opacity="${round(alpha)}"` : ""}/>`;
    shapes.push(clip ? `<g clip-path="${clip}">${drawn}</g>` : drawn);
  };

  return {
    words,
    measure: tableMeasure,
    text(text, x, y, type, ink) {
      const scale = Math.hypot(here[0], here[1]);
      const size = type.size * scale;
      const [, , , , left, baseline] = times(here, [1, 0, 0, 1, x, y]);
      const [color, a] = split(ink);
      words.push({ text, x: left, y: baseline - BASELINE[type.face] * size, type: { ...type, size, track: (type.track ?? 0) * scale }, color, alpha: alpha * a });
    },
    fill(path, paint) {
      put(path, typeof paint === "string" ? solid("fill", paint) : `fill="${blend(paint)}"`);
    },
    stroke(path, ink, width, dash = []) {
      // The renderer forgets to clip a line that is perfectly flat, so each gets a hair of height.
      put(clip ? `${path}v.01` : path, `fill="none" ${solid("stroke", ink)} stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${dash.length ? ` stroke-dasharray="${dash.join(" ")}"` : ""}`);
    },
    // The server has no fonts to print the receipt with, so photos never get this far (see picture.ts).
    photo() {},
    at({ x = 0, y = 0, turn = 0, scale = 1, stretch = 1, alpha: a = 1, clip: edge }, draw) {
      if (a <= 0.002 || scale <= 0) return;
      const was = { here, alpha, clip };
      const angle = (turn * Math.PI) / 180;
      const [cos, sin] = [Math.cos(angle) * scale, Math.sin(angle) * scale];
      here = times(here, [cos, sin, -sin * stretch, cos * stretch, x, y]);
      alpha *= a;
      if (edge) clip = define((id) => `<clipPath id="${id}"${was.clip ? ` clip-path="${was.clip}"` : ""}><path d="${edge}" transform="${matrix(here)}"/></clipPath>`);
      draw();
      ({ here, alpha, clip } = was);
    },
    svg: (width, height) =>
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs>${defs.join("")}</defs>${shapes.join("")}</svg>`,
  };
}

/* ------------------------------------------------------- what can be written */

/** Everything the server's font files have. */
const KNOWN = /[\n -~\u00a0-\u00ff‘’“”•…–—€]/;

const nearest = (char: string) => {
  if (KNOWN.test(char)) return char;
  // The files stop at western European accents, so a rarer one falls back to its plain letter.
  const plain = char.normalize("NFD")[0];
  return KNOWN.test(plain) ? plain : "";
};

/** The text in letters the server can draw, or null when too much of it would be lost. Emoji are simply left out. */
export function writable(text: string): string | null {
  const chars = [...text.normalize("NFC")];
  if (chars.some((char) => /[\p{L}\p{N}]/u.test(char) && !nearest(char))) return null;
  const left = chars.map(nearest).join("").replace(/ {2,}/g, " ").trim();
  return left || !text.trim() ? left : null;
}
