/**
 * Several files in one download. PDFs are compressed already, so the files are
 * stored as they are, which any unzip program opens.
 */

export interface ZipEntry {
  name: string;
  data: Uint8Array;
}

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let bit = 0; bit < 8; bit++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** Little-endian fields: [width in bytes, value]. */
function record(...fields: [2 | 4, number][]): Uint8Array {
  const bytes = new Uint8Array(fields.reduce((size, [width]) => size + width, 0));
  const view = new DataView(bytes.buffer);
  let at = 0;
  for (const [width, value] of fields) {
    if (width === 2) view.setUint16(at, value, true);
    else view.setUint32(at, value, true);
    at += width;
  }
  return bytes;
}

const NAMES_ARE_UTF8 = 0x0800;

/** The time stamp format from 1980 that zip still uses. */
const dosTime = (d: Date) => (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
const dosDate = (d: Date) =>
  ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();

export function zip(entries: ZipEntry[], at = new Date()): Uint8Array {
  const files: Uint8Array[] = [];
  const directory: Uint8Array[] = [];
  let offset = 0;

  for (const { name, data } of entries) {
    const label = new TextEncoder().encode(name);
    const shared: [2 | 4, number][] = [
      [2, 20],
      [2, NAMES_ARE_UTF8],
      [2, 0],
      [2, dosTime(at)],
      [2, dosDate(at)],
      [4, crc32(data)],
      [4, data.length],
      [4, data.length],
      [2, label.length],
      [2, 0],
    ];
    const head = record([4, 0x04034b50], ...shared);
    files.push(head, label, data);
    directory.push(
      record([4, 0x02014b50], [2, 20], ...shared, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]),
      label,
    );
    offset += head.length + label.length + data.length;
  }

  const size = directory.reduce((sum, part) => sum + part.length, 0);
  const count = entries.length;
  const end = record([4, 0x06054b50], [2, 0], [2, 0], [2, count], [2, count], [4, size], [4, offset], [2, 0]);

  const out = new Uint8Array(offset + size + end.length);
  let position = 0;
  for (const part of [...files, ...directory, end]) {
    out.set(part, position);
    position += part.length;
  }
  return out;
}
