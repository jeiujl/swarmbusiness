import { tableMeasure } from "./metrics";
import type { Face, Paint, Pen, Type } from "./pen";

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
  const color = (paint: Paint) =>
    typeof paint === "string"
      ? paint
      : define(
          (id) =>
            `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${round(paint.y0)}" x2="0" y2="${round(paint.y1)}"><stop offset="0" stop-color="${paint.top}"/><stop offset="1" stop-color="${paint.bottom}"/></linearGradient>`,
        );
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
      words.push({ text, x: left, y: baseline - BASELINE[type.face] * size, type: { ...type, size, track: (type.track ?? 0) * scale }, color: ink, alpha });
    },
    fill(path, paint) {
      put(path, `fill="${color(paint)}"`);
    },
    stroke(path, ink, width, dash = []) {
      put(path, `fill="none" stroke="${ink}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${dash.length ? ` stroke-dasharray="${dash.join(" ")}"` : ""}`);
    },
    at({ x = 0, y = 0, turn = 0, scale = 1, flip = false, alpha: a = 1, clip: edge }, draw) {
      if (a <= 0.002 || scale <= 0) return;
      const was = { here, alpha, clip };
      const angle = (turn * Math.PI) / 180;
      const [cos, sin] = [Math.cos(angle) * scale, Math.sin(angle) * scale];
      const up = flip ? -1 : 1;
      here = times(here, [cos, sin, -sin * up, cos * up, x, y]);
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
