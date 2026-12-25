/* Just enough of a few file formats to tell a real picture or film from a broken one. */

const starts = (file: Buffer, ...bytes: number[]) => bytes.every((b, i) => file[i] === b);

export const isPng = (file: Buffer) => starts(file, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
export const isJpeg = (file: Buffer) => starts(file, 0xff, 0xd8, 0xff);
export const isMp4 = (file: Buffer) => file.toString("latin1", 4, 8) === "ftyp";
export const isWebm = (file: Buffer) => starts(file, 0x1a, 0x45, 0xdf, 0xa3);

/** Width and height in pixels, read from the file itself. Throws if it isn't a picture. */
export function pictureSize(file: Buffer): { width: number; height: number } {
  if (isPng(file)) return { width: file.readUInt32BE(16), height: file.readUInt32BE(20) };
  if (isJpeg(file)) {
    for (let at = 2; at + 9 < file.length; ) {
      const marker = file[at + 1];
      // SOF0 to SOF15 hold the size, apart from three that mean something else.
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { width: file.readUInt16BE(at + 7), height: file.readUInt16BE(at + 5) };
      }
      at += 2 + file.readUInt16BE(at + 2);
    }
  }
  throw new Error(`Not a PNG or JPEG: starts with ${file.subarray(0, 8).toString("hex") || "nothing"}`);
}
