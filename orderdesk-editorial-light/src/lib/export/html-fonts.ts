/**
 * Public Sans inside the HTML file itself, so a quote opened from an email looks
 * the way it was sent on any computer, online or not. About 75 kB.
 */

const FACES = [
  { file: "PublicSans-400.woff", weight: 400, style: "normal" },
  { file: "PublicSans-400-italic.woff", weight: 400, style: "italic" },
  { file: "PublicSans-600.woff", weight: 600, style: "normal" },
];

export function base64(bytes: Uint8Array): string {
  let binary = "";
  // Spreading the whole file at once would overflow the call stack.
  for (let at = 0; at < bytes.length; at += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  }
  return btoa(binary);
}

/** read gets one of the files in public/fonts, from the network or from disk. */
export async function embeddedFonts(read: (file: string) => Promise<Uint8Array>): Promise<string> {
  const faces = await Promise.all(
    FACES.map(async ({ file, weight, style }) => {
      const data = base64(await read(file));
      return `@font-face{font-family:"Public Sans";font-weight:${weight};font-style:${style};src:url(data:font/woff;base64,${data}) format("woff")}`;
    }),
  );
  return faces.join("");
}

let loaded: Promise<string> | null = null;

/** The same, in the browser. Fetched once. Without a network the file falls back to system fonts. */
export function browserFonts(): Promise<string> {
  loaded ??= embeddedFonts(async (file) => {
    const response = await fetch(`/fonts/${file}`);
    if (!response.ok) throw new Error(`Could not load ${file}`);
    return new Uint8Array(await response.arrayBuffer());
  }).catch(() => {
    loaded = null;
    return "";
  });
  return loaded;
}
