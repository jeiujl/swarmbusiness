/** Why a whole file cannot be used, and what to do about it. */
export interface Refusal {
  message: string;
  fix: string;
}

export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_FILES = 12;

const CSV_ADVICE = "Save each sheet as CSV UTF-8 and choose those files instead.";

/** Files people pick by mistake, by the bytes they start with. */
const KNOWN_FORMATS: readonly { starts: readonly number[]; what: string; fix: string }[] = [
  { starts: [0x50, 0x4b, 0x03, 0x04], what: "This is an Excel workbook or a zip file.", fix: CSV_ADVICE },
  { starts: [0xd0, 0xcf, 0x11, 0xe0], what: "This is an old Excel or Word file.", fix: CSV_ADVICE },
  { starts: [0x25, 0x50, 0x44, 0x46], what: "This is a PDF.", fix: "Export the table behind it as CSV." },
  { starts: [0x1f, 0x8b], what: "This is a compressed file.", fix: "Unpack it and choose the CSV or JSON inside." },
];

const startsWith = (bytes: Uint8Array, start: readonly number[]) =>
  start.every((byte, i) => bytes[i] === byte);

/** The text in a file, whichever common encoding it was saved in. */
export function decodeFile(bytes: Uint8Array | null): { text: string } | { refused: Refusal } {
  if (!bytes) {
    return {
      refused: {
        message: "The browser could not open this.",
        fix: "If it is a folder, choose the files inside it. Otherwise check that the file is still there.",
      },
    };
  }
  if (bytes.length > MAX_FILE_BYTES) {
    return {
      refused: {
        message: `The file is larger than ${MAX_FILE_BYTES / 1024 / 1024} MB.`,
        fix: "Leave out the columns CityGap does not read, or split the file.",
      },
    };
  }
  const known = KNOWN_FORMATS.find(({ starts }) => startsWith(bytes, starts));
  if (known) return { refused: { message: known.what, fix: known.fix } };

  const text = decodeText(bytes).replace(/^\ufeff/, "");
  if (text.trim() === "") {
    return { refused: { message: "The file is empty.", fix: "Check that it was saved, and choose it again." } };
  }
  if (isBinary(text)) {
    return { refused: { message: "This is not a text file.", fix: "Choose a CSV or JSON file." } };
  }
  return { text };
}

function decodeText(bytes: Uint8Array): string {
  if (startsWith(bytes, [0xff, 0xfe])) return new TextDecoder("utf-16le").decode(bytes);
  if (startsWith(bytes, [0xfe, 0xff])) return new TextDecoder("utf-16be").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    /* Older Excel versions save CSV in the Windows encoding, where é is a single byte. */
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** Text has next to no control characters. Pictures and programs are full of them. */
function isBinary(text: string): boolean {
  const sample = text.slice(0, 8_192);
  let odd = 0;
  for (let i = 0; i < sample.length; i++) {
    const code = sample.charCodeAt(i);
    if (code < 32 && code !== 9 && code !== 10 && code !== 13) odd++;
  }
  return odd > sample.length * 0.01;
}
