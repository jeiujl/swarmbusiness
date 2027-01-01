/** What a picture that stands in a message most likely is. Nobody can read it here, so its size has to tell. */

/** ornament: an icon, a small logo, a tracker. logo: more than that, and hardly an order. list: there is room for an order on it. */
export type Picture = "ornament" | "logo" | "list";

/** In points of the screen. */
export interface Size {
  width: number;
  height: number;
}

/** In bytes. Nothing with writing on it is smaller, so it is not worth fetching. */
export const SMALLEST_PICTURE = 2_000;

/** For pictures that do not say how large they are, in bytes. */
const SMALL = 25_000;
/** Nobody puts a larger picture under each of their messages. */
const LARGEST_LOGO = 200_000;
const CALLED_LOGO = /logo|banner|signature|icon|facebook|linkedin|instagram|twitter|youtube/i;
/** Outlook numbers the pictures in a message like this, whatever they were called. */
const NUMBERED = /^image\d{3}\./i;

/** Five rows of writing at the least. A banner is wide and flat. */
const holdsAList = ({ width, height }: Size) => width >= 200 && height >= 130 && (height >= 300 || width < 2.5 * height);
/** Not even room for two rows. */
const isOrnament = ({ width, height }: Size) => width < 150 || height < 80;

/** A JPEG tells its size behind any number of other parts, each with its length in front. */
function jpegSize(view: DataView): Size | null {
  let at = 2;
  while (at + 9 < view.byteLength && view.getUint8(at) === 0xff) {
    const part = view.getUint8(at + 1);
    if (part >= 0xc0 && part <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(part)) return { width: view.getUint16(at + 7), height: view.getUint16(at + 5) };
    at += 2 + view.getUint16(at + 2);
  }
  return null;
}

/** How large it is, going by its first bytes. Null when they do not say it, or nothing that can be true. */
function sizeOf(bytes: Uint8Array): Size | null {
  if (bytes.length < 30) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const size =
    view.getUint32(0) === 0x89504e47 ? { width: view.getUint32(16), height: view.getUint32(20) }
    : view.getUint32(0) === 0x47494638 ? { width: view.getUint16(6, true), height: view.getUint16(8, true) }
    : view.getUint16(0) === 0xffd8 ? jpegSize(view)
    : null;
  return size && size.width > 0 && size.height > 0 && size.width < 30_000 && size.height < 30_000 ? size : null;
}

/** shown is how large the message draws it, where it says so. A logo may be kept at many times that size. */
export function pictureIn(name: string, bytes: Uint8Array, shown: Size | null = null): Picture {
  const size = shown ?? sizeOf(bytes);
  if (size && isOrnament(size)) return "ornament";
  if (!size && bytes.length < SMALL) return "ornament";
  if (size && !holdsAList(size)) return "logo";
  return (CALLED_LOGO.test(name) || (!size && NUMBERED.test(name))) && bytes.length < LARGEST_LOGO ? "logo" : "list";
}

/** The pictures an HTML message draws, by the name each one has in the mail, and how large where it says so. */
export type Shown = Map<string, Size | null>;

export function shownIn(html: string): Shown {
  const shown: Shown = new Map();
  for (const [tag] of html.matchAll(/<img\b[^>]{0,2000}>/gi)) {
    const name = /\bsrc\s?=\s?["']?cid:([^"'\s>]{1,300})/i.exec(tag)?.[1];
    const [width, height] = ["width", "height"].map((side) => Number(new RegExp(`\\s${side}\\s?=\\s?["']?(\\d{1,5})(?!\\d|%)`, "i").exec(tag)?.[1]));
    if (name) shown.set(name, width > 0 && height > 0 ? { width, height } : null);
  }
  return shown;
}
