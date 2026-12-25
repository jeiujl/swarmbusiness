/** Turns an uploaded picture into a letterhead logo small enough to keep in this browser. */

/** The letterhead prints a logo at most 210 by 38 points. This is that size at 300 dots to the inch. */
const MOST = { width: 875, height: 158 };
/** Room it may take in storage and in every file, as text. */
const MOST_CHARACTERS = 260_000;

export class LogoError extends Error {}

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The part of a picture that has something on it. Blank edges would only make the logo smaller. */
export function inkedArea({ data, width, height }: Pick<ImageData, "data" | "width" | "height">): Box | null {
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4;
      const blank = data[at + 3] < 12 || Math.min(data[at], data[at + 1], data[at + 2]) > 247;
      if (blank) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  return right < 0 ? null : { left, top, width: right - left + 1, height: bottom - top + 1 };
}

function canvasOf(width: number, height: number) {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  return { canvas, pen: canvas.getContext("2d", { willReadFrequently: true })! };
}

/** The logo as a data address. Rejects with a LogoError that says what to do instead. */
export async function readLogo(file: File): Promise<string> {
  if (!/^image\/(png|jpeg)$/.test(file.type)) {
    throw new LogoError("Use a PNG or JPEG file. Most drawing programs can export one.");
  }
  const picture = await createImageBitmap(file).catch(() => {
    throw new LogoError("This file could not be opened as a picture. Try exporting it again.");
  });

  // Looking for the edges of a very large picture at full size would take seconds.
  const first = Math.min(1, 1600 / Math.max(picture.width, picture.height));
  const whole = canvasOf(Math.max(1, Math.round(picture.width * first)), Math.max(1, Math.round(picture.height * first)));
  whole.pen.drawImage(picture, 0, 0, whole.canvas.width, whole.canvas.height);
  const area = inkedArea(whole.pen.getImageData(0, 0, whole.canvas.width, whole.canvas.height));
  if (!area) throw new LogoError("This picture is blank. A white logo needs a version for white paper.");

  const scale = Math.min(1, MOST.width / area.width, MOST.height / area.height);
  const logo = canvasOf(Math.max(1, Math.round(area.width * scale)), Math.max(1, Math.round(area.height * scale)));
  logo.pen.imageSmoothingQuality = "high";
  logo.pen.drawImage(whole.canvas, area.left, area.top, area.width, area.height, 0, 0, logo.canvas.width, logo.canvas.height);

  const png = logo.canvas.toDataURL("image/png");
  if (png.length <= MOST_CHARACTERS) return png;
  // A photograph. JPEG has no transparency, so it goes on white first.
  logo.pen.globalCompositeOperation = "destination-over";
  logo.pen.fillStyle = "#ffffff";
  logo.pen.fillRect(0, 0, logo.canvas.width, logo.canvas.height);
  return logo.canvas.toDataURL("image/jpeg", 0.85);
}
