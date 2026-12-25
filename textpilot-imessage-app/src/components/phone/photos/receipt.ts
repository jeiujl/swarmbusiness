import { RECEIPT, receiptTotals } from "@/lib/sim/data";
import { blur, develop, fade, glow, noise } from "./lens";

/** Twice the size it is shown at. */
const W = 408;
const H = 544;

/** The paper, before it is laid down a little crooked. */
const LEFT = 0;
const RIGHT = 262;
const TOP = 0;
const BOTTOM = 474;

const dollars = (cents: number) => (cents / 100).toFixed(2);

/** Torn off against the cutter: teeth along the bottom and the top. */
const paper = () => {
  const teeth = (y: number, dir: 1 | -1) =>
    Array.from({ length: 41 }, (_, i) => {
      const along = dir === 1 ? i / 40 : 1 - i / 40;
      return `${(LEFT + along * (RIGHT - LEFT)).toFixed(1)} ${(y + (i % 2 ? 3 : 0)).toFixed(1)}`;
    }).join("L");
  // The long edges are not quite straight: it has been in a printer, a tray and a pocket.
  return `M${teeth(TOP, 1)}Q${RIGHT + 3} ${BOTTOM * 0.4} ${RIGHT - 1} ${BOTTOM}L${teeth(BOTTOM, -1)}Q${LEFT - 3} ${BOTTOM * 0.55} ${LEFT} ${TOP}Z`;
};

const INK = "#2f3036";

function print() {
  const { subtotal, tax, tip, total } = receiptTotals();
  const row = (y: number, name: string, cents: number, size = 13.4, weight = 400) =>
    `<text y="${y}" x="20" font-size="${size}" font-weight="${weight}">${name}</text><text y="${y}" x="${RIGHT - 20}" font-size="${size}" font-weight="${weight}" text-anchor="end">${dollars(cents)}</text>`;
  const rule = (y: number) => `<path d="M20 ${y}H${RIGHT - 20}" stroke="${INK}" stroke-width="1.3" stroke-dasharray="4 4"/>`;
  const middle = (y: number, words: string, size: number, weight: number) => `<text x="${RIGHT / 2}" y="${y}" font-size="${size}" font-weight="${weight}" text-anchor="middle">${words}</text>`;
  const first = 118;
  const pitch = 25.5;
  const after = first + RECEIPT.lines.length * pitch;
  return (
    `<g fill="${INK}" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,'DejaVu Sans Mono',monospace" opacity=".92">` +
    middle(48, RECEIPT.place, 21, 700) +
    middle(70, RECEIPT.address, 12, 400) +
    rule(90) +
    RECEIPT.lines.map((l, i) => row(first + i * pitch, l.name, l.cents)).join("") +
    rule(after - 6) +
    row(after + 19, "Subtotal", subtotal) +
    row(after + 41, "Tax", tax) +
    row(after + 63, "Tip", tip) +
    row(after + 96, "Total", total, 19, 700) +
    middle(after + 134, "Come back hungry", 12, 400) +
    `</g>`
  );
}

/** Someone went down it with a pen: J by everything Jake had, and a brace round what was shared. */
function pen() {
  const first = 118;
  const pitch = 25.5;
  const at = (who: string) => RECEIPT.lines.flatMap((l, i) => (l.who === who ? [first + i * pitch] : []));
  const shared = at("both");
  const [a, b] = [shared[0] - 11, shared[shared.length - 1] + 4];
  return (
    `<g fill="none" stroke="#2443a8" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" opacity=".86">` +
    at("Jake")
      .map((y, i) => `<path d="M${5 + i * 0.6} ${y - 11}c3-1 6-1 9-.6M${10.4 + i * 0.4} ${y - 11}c.6 4 .7 7.500.1 10.400-.8 3-4.600 3.200-5.800.4"/>`)
      .join("") +
    `<path d="M14 ${a}c-5 .4-5 3-4.600 ${((b - a) * 0.34).toFixed(1)}.2 3-1.400 4-3.600 4.400 2.400.2 3.800 1.600 3.600 4.600-.4 ${((b - a) * 0.3).toFixed(1)}.2 7 5 7.200"/>` +
    `</g>`
  );
}

/** Lunch, slightly crooked on a sunny table. */
export function receipt() {
  const defs =
    fade("oak", `x1="0" y1="0" x2="1" y2="1"`, [
      [0, "#c08a57"],
      [0.5, "#a06b3f"],
      [1, "#754727"],
    ]) +
    noise("grain-1", ".0045 .17", 4, [0.2, 0.09, 0.03], 2.6, 0.98, 11) +
    noise("grain-2", ".012 .5", 3, [0.98, 0.78, 0.52], 1.8, 0.86, 5) +
    noise("fibre", ".05 .06", 4, [0.42, 0.38, 0.32], 0.55, 0.22, 3) +
    fade("curl", `x1="0" y1="0" x2="0" y2="1"`, [
      [0, "#cfc8bb"],
      [0.05, "#efebe2"],
      [0.13, "#fdfcf8"],
      [0.485, "#f8f5ee"],
      [0.5, "#e6e1d6"],
      [0.515, "#fdfbf6"],
      [0.86, "#f6f3ec"],
      [0.955, "#e2dccf"],
      [1, "#f7f4ed"],
    ]) +
    fade("across", `x1="0" y1="0" x2="1" y2="0"`, [
      [0, "#ffffff", 0.3],
      [0.5, "#ffffff", 0],
      [1, "#7a6a55", 0.2],
    ]) +
    glow("drink", `cx=".42" cy=".4" r=".62"`, [
      [0, "#d63a62"],
      [0.6, "#a81a43"],
      [1, "#6f0b2a"],
    ]) +
    glow("plate", `cx=".5" cy=".5" r=".5"`, [
      [0, "#f3efe6"],
      [0.72, "#faf7f0"],
      [0.8, "#dcd6ca"],
      [0.93, "#f6f2ea"],
      [0.94, "#2b4d8f"],
      [1, "#1f3a70"],
    ]) +
    blur("soft-1", 1.3) +
    blur("soft-2", 2.6) +
    blur("soft-4", 4) +
    blur("soft-14", 14) +
    blur("soft-20", 20);

  const board = (y: number) =>
    `<path d="M-80 ${y}H560" stroke="#3a1f0d" stroke-width="3.4" opacity=".62" filter="url(#soft-1)"/><path d="M-80 ${y + 3.2}H560" stroke="#e9b884" stroke-width="1.5" opacity=".42"/>`;

  const scene =
    // The table, running away at an angle.
    `<g transform="rotate(-9 204 272)"><rect x="-80" y="-80" width="600" height="720" fill="url(#oak)"/>` +
    `<rect x="-80" y="96" width="600" height="178" fill="#5f3417" opacity=".13"/><rect x="-80" y="452" width="600" height="200" fill="#ffd9a3" opacity=".08"/>` +
    `<rect x="-80" y="-80" width="600" height="720" filter="url(#grain-1)" opacity=".8"/><rect x="-80" y="-80" width="600" height="720" filter="url(#grain-2)" opacity=".3"/>` +
    board(96) +
    board(274) +
    board(452) +
    `</g>` +
    // Sun through a window, with the bar of the frame across it.
    `<g filter="url(#soft-14)" fill="#ffe3b0" style="mix-blend-mode:soft-light"><path d="M-60 40 250-60 470 250 120 420Z" opacity=".95"/></g>` +
    `<g filter="url(#soft-20)"><path d="M-40 420 480 150 520 620-60 640Z" fill="#241004" opacity=".34"/></g>` +
    `<path d="M60-30 330 350" stroke="#2a1306" stroke-width="13" opacity=".2" filter="url(#soft-4)"/>` +
    // Lunch, out of focus: an enamel plate with a lime, a glass of hibiscus.
    `<g filter="url(#soft-2)"><ellipse cx="6" cy="520" rx="122" ry="118" fill="#1d0d04" opacity=".5" transform="translate(12 14)"/><circle cx="2" cy="512" r="118" fill="url(#plate)"/>` +
    `<g transform="rotate(-24 60 470)"><path d="M34 452a34 34 0 0 1 60 14c-18 12-44 9-60-14Z" fill="#7fae35"/><path d="M40 455a29 29 0 0 1 48 11c-15 8-36 5-48-11Z" fill="#d8e68c"/><path d="m64 447-4 17M75 451l-6 15M53 449l1 13" stroke="#f1f6c9" stroke-width="2"/></g>` +
    `<path d="M20 430c6-7 12-6 15-1-4 6-10 7-15 1ZM96 510c7-2 11 2 10 8-7 1-11-2-10-8Z" fill="#4c7f2c"/></g>` +
    `<g filter="url(#soft-2)"><circle cx="398" cy="70" r="66" fill="#1d0d04" opacity=".55" transform="translate(9 16)"/><circle cx="392" cy="58" r="66" fill="#dfe6e8" opacity=".75"/><circle cx="392" cy="58" r="58" fill="url(#drink)"/>` +
    `<rect x="352" y="34" width="38" height="34" rx="8" fill="#ffc3d2" opacity=".5" transform="rotate(18 371 51)"/><rect x="376" y="66" width="34" height="32" rx="8" fill="#ffb3c6" opacity=".38" transform="rotate(-14 393 82)"/>` +
    `<path d="M343 38a56 56 0 0 1 24-29" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".85"/></g>` +
    // The paper: a hard shadow where it touches the wood, a soft one where it lifts.
    `<g transform="translate(76 36) rotate(-3.200 131 237)"><path d="${paper()}" fill="#1a0a02" opacity=".5" filter="url(#soft-14)" transform="translate(12 20)"/><path d="${paper()}" fill="#1a0a02" opacity=".55" filter="url(#soft-2)" transform="translate(3 4)"/>` +
    `<path d="${paper()}" fill="url(#curl)"/><path d="${paper()}" fill="url(#across)"/>${print()}${pen()}` +
    `<clipPath id="sheet"><path d="${paper()}"/></clipPath><g clip-path="url(#sheet)"><rect width="${RIGHT}" height="${BOTTOM + 4}" filter="url(#fibre)" opacity=".24"/>` +
    // The same window, falling across the paper too.
    `<path d="M-40 330 320 120 340 520-60 540Z" fill="#5b4a3a" opacity=".13" filter="url(#soft-14)"/><path d="M40-60 290 296" stroke="#5b4a3a" stroke-width="12" opacity=".13" filter="url(#soft-4)"/>` +
    // A drop of something. It was that kind of lunch.
    `<path d="M214 398c6-4 14-2 15 4s-6 10-12 8-9-8-3-12Z" fill="#c8641e" opacity=".34"/><circle cx="234" cy="416" r="2.200" fill="#c8641e" opacity=".34"/></g></g>`;

  return develop(W, H, defs, scene);
}
