/**
 * Advance widths measured from the bundled fonts, in hundredths of the font size. Labels are placed
 * before anything is drawn, and also where there is no browser to measure in, such as print exports.
 */
type WidthTable = readonly (readonly [width: number, characters: string])[];

const FRAUNCES: WidthTable = [
  [17, "'"],
  [24, " .,"],
  [31, "ijl"],
  [39, "Itf"],
  [43, "-"],
  [48, "1rsz"],
  [53, "7Jcex"],
  [57, "a3gvy5"],
  [61, "2689FSbkoqLdp"],
  [64, "4Zhnu"],
  [68, "0EPTY"],
  [72, "ABCVXR"],
  [77, "GU&K"],
  [80, "DNOQ"],
  [84, "Hw"],
  [94, "Mm"],
  [105, "W"],
];

const INTER: WidthTable = [
  [25, "ijl"],
  [28, "I "],
  [31, ".,'"],
  [35, "t"],
  [39, "fr"],
  [44, "1-"],
  [56, "7Lakvxzys"],
  [60, "5EFJcehnou"],
  [64, "023689PRSTZbdgpq&"],
  [68, "4BK"],
  [72, "ACDVXY"],
  [76, "GHNOQU"],
  [83, "w"],
  [90, "mM"],
  [100, "W"],
];

const FALLBACK_WIDTH = 64;

const lookup = (table: WidthTable) =>
  new Map(table.flatMap(([width, characters]) => [...characters].map((c) => [c, width] as const)));

const FACES = { serif: lookup(FRAUNCES), sans: lookup(INTER) };
export type Face = keyof typeof FACES;

/** Width of a line of text in pixels, within about 3% of what the browser draws. */
export function textWidth(text: string, size: number, face: Face): number {
  let hundredths = 0;
  /* Accented letters are as wide as the plain ones. */
  for (const character of text.normalize("NFD").replace(/\p{M}/gu, "")) {
    hundredths += FACES[face].get(character) ?? FALLBACK_WIDTH;
  }
  return (hundredths / 100) * size;
}
