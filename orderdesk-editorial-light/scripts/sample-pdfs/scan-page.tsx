import { Canvas, Page, Text } from "@react-pdf/renderer";
import { GLYPHS, PITCH } from "./typewriter";

/** US Letter, in points. */
const WIDE = 612;
const HIGH = 792;

/** The drawing calls these forms use. */
export interface Pen {
  save(): Pen;
  restore(): Pen;
  translate(x: number, y: number): Pen;
  scale(x: number, y: number): Pen;
  rotate(degrees: number, options?: { origin: [number, number] }): Pen;
  path(shape: string): Pen;
  moveTo(x: number, y: number): Pen;
  lineTo(x: number, y: number): Pen;
  rect(x: number, y: number, width: number, height: number): Pen;
  circle(x: number, y: number, radius: number): Pen;
  fill(): Pen;
  stroke(): Pen;
  lineWidth(width: number): Pen;
  fillColor(color: string): Pen;
  strokeColor(color: string): Pen;
  fillOpacity(share: number): Pen;
  strokeOpacity(share: number): Pen;
}

/** One stretch of typing: what is on the paper, and what the copier made of it. */
export interface Typed {
  print: string;
  read: string;
  x: number;
  /** The baseline. */
  y: number;
  size: number;
  bold?: boolean;
}

export interface Look {
  /** Degrees the sheet sat crooked on the glass. */
  tilt: number;
  paper: string;
  /** What shows past the edge of the sheet. */
  shade: string;
  ink: string;
  /** 0 is clean. Specks, uneven type and weak toner all grow with it. */
  wear: number;
  /** Holes down the left side, as black dots. */
  punched?: boolean;
  /** A light stripe down the page where the toner ran low, as an x position. */
  faded?: number;
  seed: number;
}

/** The same specks and wobbles on every run, so the files only change when the forms do. */
function dice(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function type(pen: Pen, line: Typed, look: Look, roll: () => number) {
  const unit = line.size / 100;
  const strikes = line.bold ? [0, 0.5] : [0];
  for (const strike of strikes) {
    pen.save().translate(line.x + strike, line.y).scale(unit, -unit);
    let drop = 0;
    for (const letter of line.print) {
      const wobble = letter === " " ? 0 : Math.round((roll() - 0.5) * 5 * look.wear);
      if (wobble !== drop) pen.translate(0, wobble - drop);
      drop = wobble;
      const shape = GLYPHS[letter];
      if (shape) pen.path(shape).fill();
      else if (letter !== " ") throw new Error(`The typewriter has no "${letter}"`);
      pen.translate(PITCH, 0);
    }
    pen.restore();
  }
}

const tenth = (value: number) => Math.round(value * 10) / 10;

/** Dust on the glass. Squares, because at this size nobody can tell. */
function specks(pen: Pen, look: Look, roll: () => number) {
  pen.fillColor(look.ink);
  for (const weight of [0.3, 0.5, 0.75]) {
    pen.fillOpacity(weight);
    for (let i = 0; i < 45 * look.wear; i += 1) {
      const side = tenth(0.4 + roll() * 0.9);
      pen.rect(tenth(roll() * WIDE), tenth(roll() * HIGH), side, side).fill();
    }
  }
  pen.fillOpacity(1);
}

/** A greasy thumb: many faint rounds that do not quite line up. */
export function smudge(pen: Pen, x: number, y: number, size: number) {
  pen.fillColor("#5e594d").fillOpacity(0.03);
  for (let i = 0; i < 16; i += 1) {
    const turn = i * 2.4;
    const off = size * 0.32 * Math.sqrt(i / 16);
    pen.circle(tenth(x + off * Math.cos(turn) * 1.3), tenth(y + off * Math.sin(turn)), tenth(size * (1 - i * 0.045))).fill();
  }
  pen.fillOpacity(1);
}

/** Where the page was folded for an envelope or a shirt pocket. */
export function fold(pen: Pen, y: number, look: Pick<Look, "paper" | "shade">) {
  pen.fillColor(look.shade).fillOpacity(0.016);
  for (let reach = 2; reach <= 40; reach += 2) pen.rect(0, y, WIDE, reach).fill();
  pen.fillColor(look.paper).fillOpacity(0.7).rect(0, y - 0.6, WIDE, 1.1).fill().fillOpacity(1);
}

/** What the copier's own reading left in the file: plain text, level, under the picture. */
const TextLayer = ({ typed }: { typed: Typed[] }) =>
  typed.map((line) => (
    <Text
      key={`${line.x} ${line.y}`}
      style={{
        position: "absolute",
        left: line.x,
        top: line.y - line.size,
        width: WIDE,
        fontFamily: "Courier",
        fontSize: line.size,
        lineHeight: 1,
      }}
    >
      {line.read}
    </Text>
  ));

/** The sheet, a little crooked, over the dark of the lid. */
function paper(pen: Pen, look: Look) {
  pen.fillColor(look.shade).rect(0, 0, WIDE, HIGH).fill();
  pen.save().rotate(look.tilt, { origin: [WIDE / 2, HIGH / 2] });
  pen.fillColor(look.paper).rect(0, 0, WIDE, HIGH).fill();
  pen.fillColor(look.shade).fillOpacity(0.014);
  for (let reach = 2; reach <= 56; reach += 2) pen.rect(WIDE - reach, 0, reach, HIGH).fill();
  pen.fillOpacity(1);
  if (look.punched) {
    pen.fillColor(look.ink);
    for (const y of [96, 396, 696]) pen.circle(24, y, 7).fill();
  }
}

/**
 * A page off an office copier: a picture of the paper with the copier's reading
 * of it underneath, which is how those files are really made. Selecting text or
 * dropping the file into the app gives the reading, mistakes included.
 */
export function ScanPage({ typed, look, draw }: { typed: Typed[]; look: Look; draw: (pen: Pen) => void }) {
  const paint = (pen: Pen) => {
    const roll = dice(look.seed);
    paper(pen, look);
    pen.strokeColor(look.ink);
    draw(pen);
    pen.fillColor(look.ink);
    for (const line of typed) type(pen, line, look, roll);
    if (look.faded) {
      pen.fillColor(look.paper).fillOpacity(0.5).rect(look.faded, 0, 30, HIGH).fill().fillOpacity(1);
    }
    pen.restore();
    specks(pen, look, roll);
    return null;
  };
  return (
    <Page size="LETTER">
      <TextLayer typed={typed} />
      <Canvas style={{ position: "absolute", top: 0, left: 0, width: WIDE, height: HIGH }} paint={paint} />
    </Page>
  );
}
