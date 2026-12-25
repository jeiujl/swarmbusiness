import type { ReactElement } from "react";
import { cells } from "./body";
import { fold, ScanPage, smudge, type Look, type Pen, type Typed } from "./scan-page";

/**
 * What was really typed where the copier got it wrong, in order of appearance.
 * Both sides have the same length, because a copier swaps letters, not words.
 */
export type Misread = [read: string, print: string];

/** Puts back what the paper says. Throws when a slip is not in the text, so the two cannot drift apart. */
function asPrinted(body: string, slips: Misread[]): string {
  let done = "";
  let rest = body;
  for (const [read, print] of slips) {
    const at = rest.indexOf(read);
    if (at < 0 || read.length !== print.length) throw new Error(`Cannot find the misread "${read}"`);
    done += rest.slice(0, at) + print;
    rest = rest.slice(at + read.length);
  }
  return done + rest;
}

interface Place {
  /** Left edges, one per column. The last one is reused for anything further right. */
  at: number[];
  y: number;
  size: number;
  bold?: boolean;
}

/** Lays the text out row by row. Blank rows are passed over. */
function typeset(body: string, slips: Misread[], place: (row: number, text: string) => Place): Typed[] {
  const printed = asPrinted(body, slips).split("\n").filter((row) => row.trim());
  return body
    .split("\n")
    .filter((row) => row.trim())
    .flatMap((row, index) => {
      const { at, ...rest } = place(index, row);
      const paper = cells(printed[index]);
      return cells(row).map((read, column) => ({
        read,
        print: paper[column],
        x: at[Math.min(column, at.length - 1)],
        ...rest,
      }));
    });
}

const line = (pen: Pen, x1: number, y1: number, x2: number, y2: number, width = 0.7) =>
  pen.lineWidth(width).moveTo(x1, y1).lineTo(x2, y2).stroke();

/** A name signed in a hurry, starting at the origin. */
const SIGNATURES = [
  "M0 0C6 -22 12 -26 13 -12C14 2 8 8 12 -2C16 -12 20 -10 21 -4C22 2 25 1 28 -5C31 -11 34 -8 35 -3C37 3 42 -1 45 -5C50 -12 53 -6 56 -3C62 2 74 -3 92 -9",
  "M0 -4C10 -26 22 -28 16 -12C12 0 2 6 6 -2C12 -12 26 -14 27 -6C28 0 33 0 36 -6C39 -12 41 -8 42 -3C44 2 50 -6 54 -8C60 -10 58 0 66 -3C72 -5 80 -14 86 -7",
];

const sign = (pen: Pen, x: number, y: number, which: number, scale = 1) =>
  pen.save().translate(x, y).scale(scale, scale).lineWidth(1.1).path(SIGNATURES[which]).stroke().restore();

const COPIER: Look = { tilt: -0.7, paper: "#e9e7e1", shade: "#77756f", ink: "#2b2a28", wear: 1, seed: 3318 };

/** The grain co-op's own form: ruled, with room for fourteen lines. */
export function GrainRequest({ body, slips, look }: { body: string; slips: Misread[]; look?: Partial<Look> }) {
  const top = 132;
  const pitch = 27;
  const rows = 14;
  const columns = [66, 112, 158, 262];
  const foot = body.split("\n").filter((row) => row.trim()).length - 2;
  const typed = typeset(body, slips, (row, text) => {
    if (row === 0) return { at: [58, 352], y: 88, size: 13, bold: true };
    if (row < foot && cells(text).length > 2) {
      return { at: columns, y: top + (row - 1) * pitch + 18, size: row === 1 ? 9.5 : 11.5, bold: row === 1 };
    }
    return { at: [58, 318], y: top + (rows + 1) * pitch + 34 + (row - foot) * 58, size: 11 };
  });
  return (
    <ScanPage
      typed={typed}
      look={{ ...COPIER, punched: true, ...look }}
      draw={(pen) => {
        const bottom = top + (rows + 1) * pitch;
        for (let row = 0; row <= rows + 1; row += 1) {
          line(pen, 52, top + row * pitch, 560, top + row * pitch, row < 2 || row === rows + 1 ? 1.2 : 0.5);
        }
        for (const x of [52, 104, 150, 254, 560]) line(pen, x, top, x, bottom, 0.7);
        line(pen, 52, 98, 560, 98, 1.6);
        sign(pen, 150, bottom + 78, 0, 1.1);
        sign(pen, 400, bottom + 80, 1, 1.15);
      }}
    />
  );
}

/** The quarry's half-page slip, off a copier that has seen a lot of dust. */
export function QuarrySlip({ body, slips }: { body: string; slips: Misread[] }) {
  const typed = typeset(body, slips, (row) => {
    if (row === 0) return { at: [62, 372], y: 104, size: 15, bold: true };
    if (row === 1) return { at: [62, 116, 344, 376], y: 142, size: 11.5 };
    if (row < 8) return { at: [70, 112, 304], y: 192 + (row - 2) * 32, size: 12 };
    return row === 8 ? { at: [70], y: 420, size: 12 } : { at: [388], y: 470, size: 12 };
  });
  return (
    <ScanPage
      typed={typed}
      look={{ tilt: 1.15, paper: "#dedbd3", shade: "#57554f", ink: "#262522", wear: 2.6, seed: 2207 }}
      draw={(pen) => {
        pen.lineWidth(1.8).rect(48, 74, 516, 424).stroke();
        line(pen, 48, 116, 564, 116, 1.2);
        line(pen, 114, 146, 330, 146, 0.6);
        line(pen, 374, 146, 550, 146, 0.6);
        line(pen, 48, 160, 564, 160, 1.2);
        for (let row = 0; row < 6; row += 1) line(pen, 62, 200 + row * 32, 550, 200 + row * 32, 0.5);
        sign(pen, 380, 454, 0, 1.3);
        smudge(pen, 508, 316, 30);
        smudge(pen, 118, 566, 21);
      }}
    />
  );
}

/** A list run off on the machine shop's own letterhead by a printer that needs toner. */
export function ShopList({ body, slips }: { body: string; slips: Misread[] }) {
  const typed = typeset(body, slips, (row) => {
    if (row === 0) return { at: [150], y: 84, size: 21, bold: true };
    if (row === 1) return { at: [150, 306], y: 106, size: 10 };
    if (row === 2) return { at: [92], y: 172, size: 12 };
    if (row < 11) return { at: [92, 128], y: 208 + (row - 3) * 23, size: 12 };
    return { at: [92, 204], y: 436, size: 12 };
  });
  return (
    <ScanPage
      typed={typed}
      look={{ tilt: -1.1, paper: "#ebe9e4", shade: "#8b8983", ink: "#55534e", wear: 1.4, faded: 196, seed: 7731 }}
      draw={(pen) => {
        line(pen, 60, 124, 552, 124, 2.4);
        line(pen, 60, 128, 552, 128, 0.7);
        pen.save().translate(100, 82).lineWidth(3).circle(0, 0, 17).stroke().circle(0, 0, 6).stroke();
        for (let tooth = 0; tooth < 8; tooth += 1) {
          pen.rotate(45).lineWidth(6).moveTo(0, -18).lineTo(0, -25).stroke();
        }
        pen.restore();
        sign(pen, 236, 438, 1, 0.8);
      }}
    />
  );
}

/** A fax form, sent the other way: thin paper, a streak from the roller. */
export function FaxOrder({ body, slips }: { body: string; slips: Misread[] }) {
  const typed = typeset(body, slips, (row) => {
    if (row === 0) return { at: [56, 388], y: 82, size: 12.5, bold: true };
    if (row === 1) return { at: [56], y: 108, size: 11.5 };
    if (row === 2) return { at: [64, 122], y: 156, size: 10, bold: true };
    if (row < 10) return { at: [64, 122, 226], y: 188 + (row - 3) * 29, size: 11.5 };
    return { at: [56, 388], y: 428, size: 11.5 };
  });
  return (
    <ScanPage
      typed={typed}
      look={{ tilt: 0.55, paper: "#f0efeb", shade: "#a09e98", ink: "#1d1c1a", wear: 1.8, seed: 5587 }}
      draw={(pen) => {
        line(pen, 56, 92, 556, 92, 1);
        pen.lineWidth(1).rect(52, 138, 508, 260).stroke();
        for (let row = 0; row < 8; row += 1) line(pen, 52, 168 + row * 29, 560, 168 + row * 29, row ? 0.4 : 1);
        for (const x of [112, 216]) line(pen, x, 138, x, 398, 0.6);
        pen.fillColor("#1d1c1a").fillOpacity(0.22).rect(486, 0, 0.8, 792).fill().rect(489, 0, 0.4, 792).fill();
        pen.fillOpacity(1);
      }}
    />
  );
}

/** The property manager's fax cover, copied so often that it has gone soft and grey. */
export function UnitTurns({ body, slips }: { body: string; slips: Misread[] }) {
  const typed = typeset(body, slips, (row) => {
    if (row === 0) return { at: [84], y: 96, size: 16, bold: true };
    if (row === 1) return { at: [84, 404], y: 126, size: 11 };
    if (row === 2) return { at: [84], y: 176, size: 12, bold: true };
    if (row < 9) return { at: [84, 124, 242], y: 212 + (row - 3) * 28, size: 11.5, bold: true };
    return { at: [84], y: 418, size: 12 };
  });
  return (
    <ScanPage
      typed={typed}
      look={{ tilt: -1.4, paper: "#d6d4ce", shade: "#4c4a46", ink: "#4a4843", wear: 3, punched: true, seed: 1999 }}
      draw={(pen) => {
        line(pen, 84, 136, 540, 136, 1.4);
        line(pen, 84, 388, 540, 388, 0.8);
        fold(pen, 264, { paper: "#d6d4ce", shade: "#4c4a46" });
        fold(pen, 528, { paper: "#d6d4ce", shade: "#4c4a46" });
      }}
    />
  );
}

const KPG_3318: Misread[] = [
  ["Q0120", "QO120"], ["2O AMP", "20 AMP"],
  ["Q0230", "QO230"], ["3O AMP", "30 AMP"],
  ["FR5-R-60", "FRS-R-60"], ["6O AMP 6OO V", "60 AMP 600 V"],
  ["LPJ-3O5P", "LPJ-30SP"], ["3O AMP", "30 AMP"],
  ["62O5-2R5", "6205-2RS"],
  ["UCP2O7-23", "UCP207-23"], ["I-7/16", "1-7/16"],
  ["5OOW I2/3", "SOOW 12/3"],
];

const KPG_3264: Misread[] = [
  ["5VX9OO", "5VX900"],
  ["H36IRB", "H361RB"], ["3OA 6OOV", "30A 600V"],
  ["FR5-R-2O", "FRS-R-20"], ["2O AMP 6OO V", "20 AMP 600 V"],
  ["MRO11OID", "MR0110ID"],
];

const QUARRY: Misread[] = [
  ["5VX9OO", "5VX900"],
  ["UCP2O8-24", "UCP208-24"], ["I-1/2", "1-1/2"],
  ["FR5-R-1OO", "FRS-R-100"], ["1OO amp 6OOV", "100 amp 600V"],
  ["size I", "size 1"],
];

const SHOP: Misread[] = [
  ["62O3", "6203"],
  ["I    63O8", "1    6308"],
  ["FRN-R-3O", "FRN-R-30"],
];

const DAIRY: Misread[] = [
  ["9OI3FSG2J24", "9013FSG2J24"], ["4O-6O", "40-60"],
  ["LCID12G7", "LC1D12G7"], ["I2OV", "120V"],
  ["LRDI2", "LRD12"],
  ["62O4", "6204"],
  ["5O FT", "50 FT"],
];

const TURNS: Misread[] = [
  ["PAGE I OF I", "PAGE 1 OF 1"],
  ["2O AMP", "20 AMP"],
  ["1O   T532O-W", "10   T5320-W"],
  ["1O   8O7O3-W", "10   80703-W"],
  ["SC912OB", "SC9120B"],
  ["THIII0D2OO9", "TH1110D2009"],
  ["6O WATT", "60 WATT"],
];

/** The scanned samples by file name. */
export const SCANS: Record<string, (body: string) => ReactElement> = {
  "SCAN_3318.pdf": (body) => <GrainRequest body={body} slips={KPG_3318} />,
  "SCAN_3264.pdf": (body) => <GrainRequest body={body} slips={KPG_3264} look={{ tilt: 0.9, seed: 3264, wear: 1.3 }} />,
  "scan0092.pdf": (body) => <QuarrySlip body={body} slips={QUARRY} />,
  "tillery_shop_list.pdf": (body) => <ShopList body={body} slips={SHOP} />,
  "halden_fax_order.pdf": (body) => <FaxOrder body={body} slips={DAIRY} />,
  "fax_corbin_lane_bldg_D.pdf": (body) => <UnitTurns body={body} slips={TURNS} />,
};
