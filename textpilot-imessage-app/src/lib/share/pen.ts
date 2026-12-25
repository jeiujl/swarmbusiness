/*
 * What the poster is drawn with. The preview, the still and every frame of a
 * clip use the canvas pen below. The link's preview image uses another one that
 * writes markup, so both come from the same drawing code.
 */

/** Only cuts that the server has font files for as well. */
export type Face = "serif" | "regular" | "semibold";

export type Type = {
  face: Face;
  size: number;
  /** Space added after each character, in the same units as the size. */
  track?: number;
};

/** A flat colour, or a vertical blend between two heights. */
export type Paint = string | { top: string; bottom: string; y0: number; y1: number };

export type Place = {
  x?: number;
  y?: number;
  /** Degrees, clockwise. */
  turn?: number;
  scale?: number;
  /** Upside down, as in a mirror lying under it. */
  flip?: boolean;
  alpha?: number;
  clip?: string;
};

export interface Pen {
  measure(text: string, type: Type): number;
  /** Draws from the left, with `y` on the baseline. */
  text(text: string, x: number, y: number, type: Type, color: string): void;
  /** Shapes are SVG path strings, which both pens understand. */
  fill(path: string, paint: Paint): void;
  stroke(path: string, color: string, width: number, dash?: number[]): void;
  /** Moves the origin, then turns and scales around it, for whatever is drawn inside. */
  at(place: Place, draw: () => void): void;
}

export type Families = { sans: string; serif: string };
export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

const shapes = new Map<string, Path2D>();

function shape(path: string): Path2D {
  let found = shapes.get(path);
  if (!found) {
    // Morphing shapes are new every frame, so start over rather than keep them all.
    if (shapes.size > 500) shapes.clear();
    found = new Path2D(path);
    shapes.set(path, found);
  }
  return found;
}

const weight = (face: Face) => (face === "semibold" ? 600 : 400);

/** Scripts that are safe to draw letter by letter. */
const SIMPLE = /^[ -\u024f\u2010-\u2027\u20ac\u2212]*$/;

export function canvasPen(ctx: Ctx, families: Families): Pen {
  // Typed as always there, but Safari only learned it recently.
  const tracks: boolean = "letterSpacing" in (ctx as object);

  function set({ face, size, track = 0 }: Type) {
    ctx.font = `${weight(face)} ${size}px ${face === "serif" ? families.serif : families.sans}`;
    if (tracks) ctx.letterSpacing = `${track}px`;
  }

  return {
    measure(text, type) {
      set(type);
      const width = ctx.measureText(text).width;
      return tracks || !type.track || !SIMPLE.test(text) ? width : width + type.track * text.length;
    },
    text(text, x, y, type, color) {
      set(type);
      ctx.fillStyle = color;
      if (tracks || !type.track || !SIMPLE.test(text)) {
        ctx.fillText(text, x, y);
        return;
      }
      // Measuring from the start each time keeps the kerning.
      for (let i = 0; i < text.length; i++) {
        ctx.fillText(text[i], x + ctx.measureText(text.slice(0, i + 1)).width - ctx.measureText(text[i]).width + type.track * i, y);
      }
    },
    fill(path, paint) {
      if (typeof paint === "string") ctx.fillStyle = paint;
      else {
        const blend = ctx.createLinearGradient(0, paint.y0, 0, paint.y1);
        blend.addColorStop(0, paint.top);
        blend.addColorStop(1, paint.bottom);
        ctx.fillStyle = blend;
      }
      ctx.fill(shape(path));
    },
    stroke(path, color, width, dash = []) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.setLineDash(dash);
      ctx.stroke(shape(path));
    },
    at({ x = 0, y = 0, turn = 0, scale = 1, flip = false, alpha = 1, clip }, draw) {
      if (alpha <= 0.002 || scale <= 0) return;
      ctx.save();
      ctx.translate(x, y);
      if (turn) ctx.rotate((turn * Math.PI) / 180);
      if (scale !== 1 || flip) ctx.scale(scale, flip ? -scale : scale);
      if (alpha < 1) ctx.globalAlpha *= alpha;
      if (clip) ctx.clip(shape(clip));
      draw();
      ctx.restore();
    },
  };
}

/* ----------------------------------------------------------------- shapes */

const n = (v: number) => Math.round(v * 100) / 100;

export function box(x: number, y: number, w: number, h: number, radius = 0): string {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  if (!r) return `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`;
  const arc = (dx: number, dy: number) => `a${n(r)} ${n(r)} 0 0 1 ${n(dx)} ${n(dy)}`;
  return `M${n(x + r)} ${n(y)}h${n(w - 2 * r)}${arc(r, r)}v${n(h - 2 * r)}${arc(-r, r)}h${n(2 * r - w)}${arc(-r, -r)}v${n(2 * r - h)}${arc(r, -r)}Z`;
}

export const dot = (x: number, y: number, r: number) => `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 1 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 1 ${n(-2 * r)} 0Z`;

export const line = (points: readonly (readonly [number, number])[]) => points.map(([x, y], i) => `${i ? "L" : "M"}${n(x)} ${n(y)}`).join("");

/* ------------------------------------------------------------------- text */

/** Splits a word that is wider than the line, a link for example, so it can't run off the picture. */
function chop(pen: Pen, word: string, type: Type, width: number): string[] {
  const pieces: string[] = [];
  let piece = "";
  for (const char of word) {
    if (piece && pen.measure(piece + char, type) > width) {
      pieces.push(piece);
      piece = "";
    }
    piece += char;
  }
  return piece ? [...pieces, piece] : pieces;
}

export function wrap(pen: Pen, text: string, type: Type, width: number): string[] {
  return text.split("\n").flatMap((paragraph) => {
    const lines: string[] = [];
    let current = "";
    for (const word of paragraph.split(/ +/)) {
      const longer = current ? `${current} ${word}` : word;
      if (pen.measure(longer, type) <= width) {
        current = longer;
        continue;
      }
      if (current) lines.push(current);
      const pieces = chop(pen, word, type, width);
      current = pieces.pop() ?? "";
      lines.push(...pieces);
    }
    return [...lines, current];
  });
}

/** Wraps to the same number of lines, but as evenly as it can, for text big enough that a lone last word shows. */
export function balance(pen: Pen, text: string, type: Type, width: number): string[] {
  const lines = wrap(pen, text, type, width);
  if (lines.length < 2) return lines;
  let low = width / lines.length;
  let high = width;
  while (high - low > type.size / 20) {
    const middle = (low + high) / 2;
    if (wrap(pen, text, type, middle).length > lines.length) low = middle;
    else high = middle;
  }
  return wrap(pen, text, type, high);
}

/** Shortens to one line and shows that it did. */
export function ellipsis(pen: Pen, text: string, type: Type, width: number): string {
  if (pen.measure(text, type) <= width) return text;
  let end = text.length;
  while (end > 1 && pen.measure(`${text.slice(0, end).trimEnd()}…`, type) > width) end--;
  return `${text.slice(0, end).trimEnd()}…`;
}
