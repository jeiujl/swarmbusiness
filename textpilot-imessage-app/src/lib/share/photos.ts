import { doorstep } from "@/components/phone/photos/doorstep";
import { receipt } from "@/components/phone/photos/receipt";
import type { PhotoId } from "@/lib/sim/types";

/*
 * The photos in the thread, ready for a canvas. Each is a drawing with a lens
 * over it, too slow to work out for every frame, so it is printed once and the
 * print is what gets drawn.
 */

/** Size of a print in pixels: enough for the largest one on a poster. */
const PRINTS: Record<PhotoId, { w: number; h: number; take: () => string }> = {
  receipt: { w: 612, h: 816, take: receipt },
  doorstep: { w: 804, h: 603, take: doorstep },
};

const printed = new Map<PhotoId, HTMLCanvasElement>();

/** The print, if it has been made. */
export const photo = (id: PhotoId) => printed.get(id);

/** Makes the print, unless there is one already. */
export async function develop(id: PhotoId): Promise<void> {
  if (printed.has(id)) return;
  const { w, h, take } = PRINTS[id];
  const image = new Image();
  // It comes as a style, wrapped in url("…").
  image.src = take().slice(5, -2);
  await image.decode();
  const print = document.createElement("canvas");
  print.width = w;
  print.height = h;
  print.getContext("2d")!.drawImage(image, 0, 0, w, h);
  printed.set(id, print);
}
