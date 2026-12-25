import type { Face, Type } from "./pen";

/*
 * How wide text is without a browser to ask: advance widths from the font files
 * in src/fonts, in thousandths of an em. Used for the link's preview image, which
 * is laid out on the server, and in tests.
 */

/** From space to ~. */
const WIDTHS: Record<Face, number[]> = {
  regular: [
    281, 288, 466, 633, 642, 982, 644, 300, 365, 365, 501, 662, 288, 460, 288, 360, 631, 407, 610, 618, 646, 593, 620, 566, 619, 620, 288, 302, 662, 662, 662, 511,
    966, 690, 654, 730, 722, 601, 590, 746, 743, 269, 571, 672, 565, 903, 753, 765, 639, 765, 644, 642, 646, 744, 690, 985, 682, 679, 629, 365, 360, 365, 471, 456,
    323, 562, 612, 571, 612, 583, 370, 613, 591, 242, 242, 549, 242, 876, 591, 600, 612, 612, 376, 528, 327, 591, 562, 818, 546, 562, 552, 426, 333, 426, 662,
  ],
  semibold: [
    252, 321, 523, 644, 650, 1004, 663, 326, 373, 373, 540, 673, 319, 465, 319, 379, 660, 423, 623, 636, 666, 612, 640, 576, 640, 640, 319, 329, 673, 673, 673, 543,
    999, 728, 659, 737, 722, 605, 588, 749, 746, 277, 580, 703, 565, 922, 759, 769, 645, 773, 652, 650, 660, 736, 728, 1020, 720, 713, 652, 373, 379, 373, 481, 469,
    351, 574, 624, 583, 624, 591, 389, 625, 612, 262, 262, 569, 262, 900, 612, 609, 624, 624, 397, 549, 353, 612, 587, 839, 569, 588, 566, 455, 359, 455, 673,
  ],
  serif: [
    170, 237, 371, 635, 417, 590, 579, 233, 340, 340, 444, 531, 217, 430, 213, 258, 460, 249, 404, 371, 393, 382, 404, 364, 433, 402, 213, 217, 531, 531, 531, 317,
    660, 457, 478, 480, 530, 453, 408, 521, 546, 249, 249, 496, 413, 665, 540, 540, 466, 540, 513, 407, 461, 536, 457, 651, 546, 477, 427, 325, 258, 325, 433, 376,
    354, 399, 443, 339, 457, 355, 288, 402, 470, 223, 215, 451, 220, 704, 470, 408, 444, 442, 318, 308, 259, 454, 393, 597, 385, 401, 353, 318, 252, 318, 531,
  ],
};

/** In the same order as the faces. */
const OTHERS: Record<string, Record<Face, number>> = {
  "’": { regular: 261, semibold: 294, serif: 166 },
  "‘": { regular: 261, semibold: 294, serif: 166 },
  "“": { regular: 440, semibold: 507, serif: 316 },
  "”": { regular: 440, semibold: 501, serif: 316 },
  "…": { regular: 864, semibold: 956, serif: 533 },
  "–": { regular: 500, semibold: 500, serif: 510 },
  "—": { regular: 1000, semibold: 1000, serif: 720 },
  "•": { regular: 563, semibold: 503, serif: 301 },
  "°": { regular: 456, semibold: 458, serif: 426 },
  "€": { regular: 667, semibold: 679, serif: 495 },
  "£": { regular: 611, semibold: 629, serif: 520 },
};

function em(char: string, face: Face): number {
  const letter = WIDTHS[face][char.charCodeAt(0) - 32];
  if (letter !== undefined) return letter;
  // An accent sits on top of its letter and takes no room of its own. A space that holds two words together is still a space.
  const plain = char === "\u00a0" ? " " : char.normalize("NFD")[0];
  const known = WIDTHS[face][plain.charCodeAt(0) - 32] ?? OTHERS[plain]?.[face];
  // Everything else is probably an emoji or a script with square letters.
  return known ?? (char.length > 1 || char > "\u2fff" ? 1150 : 650);
}

export function tableMeasure(text: string, { face, size, track = 0 }: Type): number {
  let width = 0;
  for (const char of text) width += (em(char, face) / 1000) * size + track;
  return width;
}
