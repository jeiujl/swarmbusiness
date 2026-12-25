import { FORMATS } from "./layout";
import type { Look } from "./player";
import { fontsReady, render } from "./render";

/** The finished poster at full size, as a PNG. */
export async function makeStill({ scene, format, theme }: Look): Promise<Blob> {
  await fontsReady();
  const canvas = document.createElement("canvas");
  canvas.width = FORMATS[format].w;
  canvas.height = FORMATS[format].h;
  render(canvas.getContext("2d")!, { scene, format, theme, time: scene.length });
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The browser returned no image"))), "image/png"));
}
