/*
 * What makes a drawing pass for a photo: soft shadows, texture, a corner that
 * falls off into the dark, and grain over everything. Used as an image rather
 * than as part of the page, so the browser works the filters out once and
 * scrolls the result around like any other picture.
 */

/** Noise as alpha: `rgb` where there is a lot of it, nothing where there's little. */
export const noise = (id: string, frequency: string, octaves: number, rgb: [number, number, number], gain: number, floor: number, seed = 1) =>
  `<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${frequency}" numOctaves="${octaves}" seed="${seed}"/><feColorMatrix values="0 0 0 0 ${rgb[0]} 0 0 0 0 ${rgb[1]} 0 0 0 0 ${rgb[2]} ${gain} 0 0 0 ${-floor}"/></filter>`;

export const blur = (id: string, by: number) => `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${by}"/></filter>`;

export const fade = (id: string, way: string, stops: [at: number, color: string, opacity?: number][]) =>
  `<linearGradient id="${id}" ${way}>${stopsOf(stops)}</linearGradient>`;

export const glow = (id: string, way: string, stops: [at: number, color: string, opacity?: number][]) => `<radialGradient id="${id}" ${way}>${stopsOf(stops)}</radialGradient>`;

const stopsOf = (stops: [at: number, color: string, opacity?: number][]) =>
  stops.map(([at, color, opacity = 1]) => `<stop offset="${at}" stop-color="${color}" stop-opacity="${opacity}"/>`).join("");

/** The finished picture, as something a style can point at. */
export function develop(w: number, h: number, defs: string, scene: string) {
  const lens =
    noise("grain", ".82", 2, [0.5, 0.5, 0.5], 1.6, 0.42, 7) +
    glow("corners", `cx="${w * 0.46}" cy="${h * 0.42}" r="${Math.hypot(w, h) * 0.62}" gradientUnits="userSpaceOnUse"`, [
      [0.45, "#120a04", 0],
      [1, "#120a04", 0.46],
    ]);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs>${defs}${lens}</defs>${scene}` +
    `<rect width="${w}" height="${h}" fill="url(#corners)"/><rect width="${w}" height="${h}" filter="url(#grain)" opacity=".34" style="mix-blend-mode:soft-light"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
