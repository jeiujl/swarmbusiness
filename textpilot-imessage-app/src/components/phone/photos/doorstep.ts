import { blur, develop, fade, glow, noise } from "./lens";

/** Twice the size it is shown at. */
const W = 536;
const H = 402;

type Point = readonly [number, number];
type Face = readonly [Point, Point, Point, Point];

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** A place on a face, `u` along it and `v` down it, both from 0 to 1. */
const on = ([a, b, c, d]: Face, u: number, v: number): Point => [mix(mix(a[0], b[0], u), mix(d[0], c[0], u), v), mix(mix(a[1], b[1], u), mix(d[1], c[1], u), v)];
const shape = (points: readonly Point[]) => `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z`;
const patch = (face: Face, u0: number, v0: number, u1: number, v1: number) => shape([on(face, u0, v0), on(face, u1, v0), on(face, u1, v1), on(face, u0, v1)]);
/** The same "random" numbers every time, so the leaves stay where they grew. */
const scatter = (i: number, salt: number) => {
  const n = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

const GREENS = ["#7f9d89", "#76957f", "#86a48f", "#6f8e79", "#7b9a85"];

/** Painted boards, a rail across them top and bottom. */
function fence() {
  const board = (x: number, w: number, i: number) =>
    `<rect x="${x}" y="-6" width="${w}" height="226" fill="${GREENS[i % GREENS.length]}"/><rect x="${x}" y="-6" width="${w}" height="226" fill="url(#round)"/>`;
  const rail = (x: number, y: number, w: number) =>
    `<rect x="${x}" y="${y + 9}" width="${w}" height="20" fill="#1c2b22" opacity=".42" filter="url(#soft-3)"/><rect x="${x}" y="${y}" width="${w}" height="21" fill="#7c9b86"/><rect x="${x}" y="${y}" width="${w}" height="2.500" fill="#c2d6c4" opacity=".75"/><rect x="${x}" y="${y + 18}" width="${w}" height="3" fill="#41584a" opacity=".6"/>`;
  return (
    `<rect y="-6" width="${W}" height="230" fill="#33463a"/>` +
    // Someone's garden, bright through the gap where the gate isn't quite shut.
    `<rect x="322" y="-6" width="18" height="230" fill="url(#garden)"/>` +
    Array.from({ length: 7 }, (_, i) => board(-12 + i * 43.5, 40, i)).join("") +
    rail(-10, 34, 304) +
    rail(-10, 160, 304) +
    // The post it closes against.
    `<rect x="291" y="-6" width="32" height="232" fill="#6c8a76"/><rect x="291" y="-6" width="32" height="232" fill="url(#round)"/><rect x="319" y="-6" width="4" height="232" fill="#e8f0cf" opacity=".5"/>` +
    // The gate.
    Array.from({ length: 5 }, (_, i) => board(340 + i * 41, 38, i + 2)).join("") +
    `<path d="M345 180 536 46v24L345 204Z" fill="#1c2b22" opacity=".4" filter="url(#soft-3)" transform="translate(0 9)"/><path d="M345 176 536 42v26L345 202Z" fill="#7a9984"/><path d="M345 176 536 42" stroke="#c2d6c4" stroke-width="2.200" opacity=".7"/>` +
    rail(340, 30, 200) +
    rail(340, 164, 200) +
    // The latch.
    `<g><path d="M306 104h54" stroke="#0d1510" stroke-width="9" stroke-linecap="round" opacity=".45" filter="url(#soft-1)" transform="translate(2 5)"/><rect x="298" y="93" width="20" height="24" rx="3" fill="#23282a"/><rect x="344" y="90" width="22" height="30" rx="3" fill="#23282a"/><path d="M306 104h54" stroke="#3a4144" stroke-width="7" stroke-linecap="round"/><path d="M307 102h51" stroke="#a9b4b6" stroke-width="1.600" stroke-linecap="round" opacity=".8"/><circle cx="355" cy="104" r="6.500" fill="#2b3134"/><circle cx="353.500" cy="102.500" r="2" fill="#c8d0d1"/></g>` +
    // Weather.
    `<rect y="-6" width="${W}" height="232" filter="url(#grain-up)" opacity=".5"/>`
  );
}

/** Stone, laid in rows that run away from you. */
function ground() {
  const rows = [214, 236, 266, 308, 372, 470];
  const at = (k: number, y: number) => 250 + k * 0.62 * (y + 150);
  const stones = rows.slice(0, -1).flatMap((y, r) =>
    Array.from({ length: 12 }, (_, i) => {
      const k = i - 6 + (r % 2 ? 0.5 : 0);
      const tone = scatter(i, r + 1);
      const corners: Face = [
        [at(k * 0.36, y) + 1, y + 1],
        [at((k + 1) * 0.36, y) - 1, y + 1],
        [at((k + 1) * 0.36, rows[r + 1]) - 1.4, rows[r + 1] - 1.4],
        [at(k * 0.36, rows[r + 1]) + 1.4, rows[r + 1] - 1.4],
      ];
      return `<path d="${shape(corners)}" fill="${tone > 0.66 ? "#beb3a3" : tone > 0.33 ? "#b3a898" : "#a99d8d"}"/>`;
    }),
  );
  return `<rect y="212" width="${W}" height="200" fill="#6e6457"/>${stones.join("")}<rect y="212" width="${W}" height="200" filter="url(#speckle)" opacity=".7"/><rect y="212" width="${W}" height="200" fill="url(#near)"/>`;
}

const TOP: Face = [
  [118, 196],
  [262, 238],
  [356, 184],
  [222, 152],
];
const LIT: Face = [
  [118, 196],
  [262, 238],
  [262, 352],
  [126, 296],
];
const SHADE: Face = [
  [262, 238],
  [356, 184],
  [350, 282],
  [262, 352],
];

/** Brown cardboard, tape over the top, a label, and the two arrows nobody reads. */
function parcel() {
  // On the top face `u` runs along the front edge and `v` from the front to the back.
  const lid: Face = [TOP[0], TOP[1], TOP[2], TOP[3]];
  const bars = Array.from({ length: 13 }, (_, i) => ({ u: 0.69 + i * 0.0185, w: scatter(i, 9) > 0.5 ? 0.0115 : 0.006 }));
  const arrow = (u: number) =>
    `<path d="${shape([on(LIT, u, 0.4), on(LIT, u + 0.055, 0.53), on(LIT, u + 0.018, 0.53), on(LIT, u + 0.018, 0.74), on(LIT, u - 0.018, 0.74), on(LIT, u - 0.018, 0.53), on(LIT, u - 0.055, 0.53)])}"/>`;
  return (
    `<path d="M120 300 262 362 430 336 470 276 352 246Z" fill="#160e06" opacity=".5" filter="url(#soft-9)"/><path d="M124 296 262 354 352 284" fill="none" stroke="#120a04" stroke-width="9" opacity=".6" filter="url(#soft-3)"/>` +
    `<path d="${shape(LIT)}" fill="url(#lit)"/><path d="${shape(SHADE)}" fill="url(#shade)"/><path d="${shape(lid)}" fill="url(#lid)"/>` +
    `<clipPath id="carton"><path d="${shape(LIT)}${shape(SHADE)}${shape(lid)}"/></clipPath><g clip-path="url(#carton)"><rect x="110" y="146" width="256" height="212" filter="url(#kraft)" opacity=".26"/></g>` +
    // Where the flaps meet, and the tape that keeps them there.
    `<path d="M${on(lid, 0.5, 0).join(" ")}L${on(lid, 0.5, 1).join(" ")}" stroke="#5f3d1d" stroke-width="1.800" opacity=".7"/>` +
    `<path d="${patch(lid, 0.41, 0, 0.59, 1)}" fill="url(#tape)" opacity=".82"/><path d="${patch(LIT, 0.41, 0, 0.59, 0.29)}" fill="#dcc08f" opacity=".85"/>` +
    `<path d="${patch(lid, 0.44, 0.18, 0.47, 0.82)}" fill="#fff8e6" opacity=".45" filter="url(#soft-1)"/>` +
    // The label.
    `<path d="${patch(lid, 0.655, 0.17, 0.955, 0.83)}" fill="#3b2511" opacity=".35" transform="translate(1 2)" filter="url(#soft-1)"/><path d="${patch(lid, 0.655, 0.17, 0.955, 0.83)}" fill="#fcfbf7"/>` +
    `<path d="${patch(lid, 0.685, 0.68, 0.8, 0.76)}" fill="#12335f"/><path d="${patch(lid, 0.685, 0.575, 0.9, 0.605)}${patch(lid, 0.685, 0.51, 0.86, 0.54)}" fill="#7d7a74"/>` +
    `<path d="${bars.map((b) => patch(lid, b.u, 0.24, b.u + b.w, 0.44)).join("")}" fill="#1c1c1e"/>` +
    `<g fill="#6f4a26" opacity=".62">${arrow(0.76)}${arrow(0.89)}</g>` +
    // Light catches the edges. One corner has been dropped on.
    `<path d="M${TOP[0].join(" ")}L${TOP[1].join(" ")}L${TOP[2].join(" ")}" fill="none" stroke="#f6dfb8" stroke-width="1.700" stroke-linejoin="round" opacity=".8"/><path d="M${TOP[1].join(" ")}L${SHADE[3].join(" ")}" stroke="#e2bd88" stroke-width="1.300" opacity=".7"/>` +
    `<path d="M262 238c-9 3-13 9-12 16 6 1 11-2 14-7 4 3 8 3 12 0-1-6-6-9-14-9Z" fill="#8d6236" opacity=".35" filter="url(#soft-1)"/>`
  );
}

/** A pot by the fence, and something growing near the lens. */
function leaves() {
  const leaf = (x: number, y: number, long: number, turn: number, color: string) =>
    `<path d="M0 0C${long * 0.3} ${-long * 0.28} ${long * 0.75} ${-long * 0.24} ${long} 0 ${long * 0.75} ${long * 0.24} ${long * 0.3} ${long * 0.28} 0 0Z" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(0)})" fill="${color}"/>`;
  const tones = ["#2f5a2b", "#3f7336", "#548c42", "#75a953", "#a4c76c"];
  const bush = Array.from({ length: 70 }, (_, i) => {
    const angle = -180 + scatter(i, 2) * 180;
    const out = scatter(i, 3) * 62;
    return leaf(22 + Math.cos((angle * Math.PI) / 180) * out, 196 + Math.sin((angle * Math.PI) / 180) * out * 1.35, 24 + scatter(i, 4) * 16, angle + (scatter(i, 5) - 0.5) * 70, tones[Math.min(4, Math.floor((i / 70) * 5))]);
  }).join("");
  const near = [
    leaf(560, 330, 120, -162, "#1f4420"),
    leaf(566, 372, 150, -174, "#2c5a28"),
    leaf(548, 420, 130, -150, "#1b3b1c"),
    leaf(570, 398, 118, 176, "#47803a"),
    leaf(500, 430, 90, -118, "#2c5a28"),
  ].join("");
  return {
    pot: `<ellipse cx="34" cy="300" rx="70" ry="16" fill="#140c05" opacity=".5" filter="url(#soft-9)"/><path d="M-28 206H74L62 300c-20 9-60 9-78 0Z" fill="url(#clay)"/><path d="M-32 200H78v17H-32Z" fill="#c77a4e"/><path d="M-32 214H78v5H-32Z" fill="#6d3a1f" opacity=".5"/><g filter="url(#soft-1)">${bush}</g>`,
    near: `<g filter="url(#soft-9)">${near}</g>`,
  };
}

/** What the courier sent: it's here, it's fine, it's where you said. */
export function doorstep() {
  const defs =
    fade("round", `x1="0" y1="0" x2="1" y2="0"`, [
      [0, "#ffffff", 0.28],
      [0.08, "#ffffff", 0.06],
      [0.86, "#1c2b22", 0.05],
      [1, "#1c2b22", 0.42],
    ]) +
    fade("garden", `x1="0" y1="0" x2="0" y2="1"`, [
      [0, "#f8fbe6"],
      [0.5, "#dcebb0"],
      [1, "#b6cf7c"],
    ]) +
    fade("near", `x1="0" y1="0" x2="0" y2="1"`, [
      [0, "#2a2118", 0.5],
      [0.16, "#2a2118", 0.14],
      [1, "#fff2d8", 0.08],
    ]) +
    fade("lid", `x1="0" y1="1" x2="1" y2="0"`, [
      [0, "#e6c190"],
      [1, "#d3a773"],
    ]) +
    fade("lit", `x1="0" y1="0" x2=".3" y2="1"`, [
      [0, "#cf9f69"],
      [1, "#ab7a47"],
    ]) +
    fade("shade", `x1="0" y1="0" x2=".4" y2="1"`, [
      [0, "#93653a"],
      [1, "#6f4925"],
    ]) +
    fade("tape", `x1="0" y1="1" x2="1" y2="0"`, [
      [0, "#e9d2a6"],
      [0.5, "#f5e6c6"],
      [1, "#e3c995"],
    ]) +
    fade("clay", `x1="0" y1="0" x2="1" y2="0"`, [
      [0, "#c0734a"],
      [0.45, "#b76a42"],
      [1, "#7d4325"],
    ]) +
    glow("sun", `cx=".5" cy=".5" r=".5"`, [
      [0, "#fff3cc", 1],
      [1, "#fff3cc", 0],
    ]) +
    noise("grain-up", ".09 .008", 4, [0.1, 0.17, 0.12], 2.2, 0.92, 8) +
    noise("speckle", ".5 .42", 3, [0.22, 0.18, 0.13], 1.9, 0.84, 2) +
    noise("kraft", ".7 .11", 3, [0.34, 0.2, 0.08], 1.5, 0.66, 6) +
    blur("soft-1", 1.1) +
    blur("soft-3", 3) +
    blur("soft-9", 9);

  const { pot, near } = leaves();
  const dapple = (x: number, y: number, rx: number, ry: number, turn: number, opacity: number) =>
    `<ellipse rx="${rx}" ry="${ry}" fill="url(#sun)" opacity="${opacity}" transform="translate(${x} ${y}) rotate(${turn})"/>`;
  const scene =
    fence() +
    ground() +
    `<rect y="206" width="${W}" height="16" fill="#140d06" opacity=".55" filter="url(#soft-3)"/>` +
    pot +
    parcel() +
    // Afternoon sun, broken up by a tree we can't see.
    `<g style="mix-blend-mode:soft-light">${dapple(196, 70, 170, 74, -28, 0.95)}${dapple(420, 120, 120, 60, -28, 0.8)}${dapple(150, 330, 150, 44, -10, 0.85)}${dapple(400, 372, 130, 34, -8, 0.7)}${dapple(214, 214, 130, 60, -14, 0.9)}</g>` +
    `<path d="M-20-20H230L60 130-20 176Z" fill="#0e1710" opacity=".26" filter="url(#soft-9)"/>` +
    near;

  return develop(W, H, defs, scene);
}
