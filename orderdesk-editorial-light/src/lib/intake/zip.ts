/**
 * Reads files out of a zip, which is what .xlsx and .docx are. Goes by the list
 * at the end of the archive, the way the format asks, and never unpacks more
 * than a document could hold.
 */

const END = 0x06054b50;
const LISTED = 0x02014b50;
const LOCAL = 0x04034b50;
/** A tiny archive can unpack to gigabytes. */
const MOST_BYTES = 60_000_000;

interface Entry {
  at: number;
  packed: number;
  method: number;
  locked: boolean;
}

export class ZipError extends Error {
  constructor(readonly why: "damaged" | "locked" | "too-big") {
    super(why);
  }
}

async function inflated(bytes: Uint8Array<ArrayBuffer>, left: number): Promise<Uint8Array> {
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > left) {
      await reader.cancel();
      throw new ZipError("too-big");
    }
    parts.push(value);
  }
  const whole = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    whole.set(part, at);
    at += part.length;
  }
  return whole;
}

export class Zip {
  private readonly entries = new Map<string, Entry>();
  private readonly view: DataView;
  private left = MOST_BYTES;

  constructor(private readonly bytes: Uint8Array<ArrayBuffer>) {
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let end = bytes.length - 22;
    const first = Math.max(0, end - 65_536);
    while (end >= first && this.view.getUint32(end, true) !== END) end--;
    if (end < first) throw new ZipError("damaged");
    const count = this.view.getUint16(end + 10, true);
    let at = this.view.getUint32(end + 16, true);
    for (let i = 0; i < count && at + 46 <= bytes.length; i++) {
      if (this.view.getUint32(at, true) !== LISTED) break;
      const named = this.view.getUint16(at + 28, true);
      const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + named));
      this.entries.set(name.replaceAll("\\", "/"), {
        locked: (this.view.getUint16(at + 8, true) & 1) === 1,
        method: this.view.getUint16(at + 10, true),
        packed: this.view.getUint32(at + 20, true),
        at: this.view.getUint32(at + 42, true),
      });
      at += 46 + named + this.view.getUint16(at + 30, true) + this.view.getUint16(at + 32, true);
    }
  }

  get names(): string[] {
    return [...this.entries.keys()];
  }

  has(name: string): boolean {
    return this.entries.has(name);
  }

  /** The text of one file, or null when it is not there. */
  async text(name: string): Promise<string | null> {
    const entry = this.entries.get(name);
    if (!entry) return null;
    if (entry.locked) throw new ZipError("locked");
    if (entry.at + 30 > this.bytes.length || this.view.getUint32(entry.at, true) !== LOCAL) throw new ZipError("damaged");
    const from = entry.at + 30 + this.view.getUint16(entry.at + 26, true) + this.view.getUint16(entry.at + 28, true);
    const packed = this.bytes.slice(from, from + entry.packed);
    if (entry.method !== 0 && entry.method !== 8) throw new ZipError("damaged");
    const plain = entry.method === 0 ? packed : await inflated(packed, this.left);
    this.left -= plain.length;
    if (this.left < 0) throw new ZipError("too-big");
    return new TextDecoder().decode(plain);
  }
}
