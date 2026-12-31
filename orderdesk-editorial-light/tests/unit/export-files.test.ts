import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { contrast, formInks, READABLE } from "@/lib/export/color";
import { eml } from "@/lib/export/eml";
import { quoteFileName, safeFileName } from "@/lib/export/filenames";
import { base64 } from "@/lib/export/html-fonts";
import { inkedArea } from "@/lib/export/logo";
import { emailSubject, quoteMessage } from "@/lib/export/quote-email";
import { plainAscii, printable, textWidth, wrapText } from "@/lib/export/text-fit";
import { crc32, zip } from "@/lib/export/zip";
import type { QuoteLine } from "@/lib/types";
import { BRAND, ONE_LINE, quoteOf, TYPICAL } from "./export-fixtures";

const bytes = (text: string) => new TextEncoder().encode(text);

describe("zip", () => {
  it("knows the published check value", () => {
    expect(crc32(bytes("123456789"))).toBe(0xcbf43926);
  });

  it("opens in another program, names and contents intact", () => {
    const folder = mkdtempSync(path.join(tmpdir(), "orderdesk-zip-"));
    try {
      const big = Uint8Array.from({ length: 200_000 }, (_, i) => (i * 31) % 256);
      const file = path.join(folder, "quotes.zip");
      writeFileSync(
        file,
        zip([
          { name: "Q-10432 Dorsey Mechanical.pdf", data: big },
          { name: "Q-10433 Peña & Söhne.pdf", data: bytes("hello") },
          { name: "empty.txt", data: new Uint8Array() },
        ]),
      );
      const listing = execFileSync(
        "python3",
        [
          "-I",
          "-c",
          "import sys,zipfile;z=zipfile.ZipFile(sys.argv[1]);print(z.testzip());[print(i.filename,i.file_size) for i in z.infolist()];z.extractall(sys.argv[2])",
          file,
          folder,
        ],
        { encoding: "utf8", env: { ...process.env, PYTHONIOENCODING: "utf8" } },
      );
      expect(listing.trim().split("\n")).toEqual([
        "None",
        "Q-10432 Dorsey Mechanical.pdf 200000",
        "Q-10433 Peña & Söhne.pdf 5",
        "empty.txt 0",
      ]);
      expect(new Uint8Array(readFileSync(path.join(folder, "Q-10432 Dorsey Mechanical.pdf")))).toEqual(big);
    } finally {
      rmSync(folder, { recursive: true });
    }
  });
});

describe("the email draft", () => {
  const draft = eml(
    {
      to: ["mike@dorsey.example", "Bad <x>\r\nBcc: all@example.com"],
      subject: "Re: 3½\" straps — Peña job (quote Q-10432)",
      text: "Mike,\n\nÜber.",
      html: "<p>Mike, Über</p>",
      attachments: [{ filename: "Q-10432 Peña.pdf", type: "application/pdf", data: bytes("%PDF-1.7") }],
    },
    "Q-10432-1",
    new Date("2027-01-12T14:00:00Z"),
  );

  it("is marked unsent and has no sender, so it opens as the rep's own draft", () => {
    expect(draft.startsWith("X-Unsent: 1\r\n")).toBe(true);
    expect(draft).toMatch(/\r\nMessage-ID: <[^>\s]+@[^>\s]+>\r\n/);
    expect(draft).not.toMatch(/^From:/m);
  });

  it("reads back in another program with its text, table and attachment", () => {
    const folder = mkdtempSync(path.join(tmpdir(), "orderdesk-eml-"));
    try {
      const file = path.join(folder, "draft.eml");
      writeFileSync(file, draft);
      const read = JSON.parse(
        execFileSync(
          "python3",
          [
            "-I",
            "-c",
            `
import sys,json,email
from email import policy
m=email.message_from_binary_file(open(sys.argv[1],'rb'),policy=policy.default)
print(json.dumps({"subject":m["subject"],"to":m["to"],"bcc":m["bcc"],
 "text":m.get_body(("plain",)).get_content(),"html":m.get_body(("html",)).get_content(),
 "files":[(a.get_filename(),a.get_content_type(),a.get_content().decode()) for a in m.iter_attachments()]}))`,
            file,
          ],
          { encoding: "utf8" },
        ),
      );
      expect(read.subject).toBe("Re: 3½\" straps — Peña job (quote Q-10432)");
      expect(read.to).toContain("mike@dorsey.example");
      expect(read.bcc).toBeNull();
      expect(read.text.replace(/\r/g, "")).toBe("Mike,\n\nÜber.");
      expect(read.html.trim()).toBe("<p>Mike, Über</p>");
      expect(read.files).toEqual([["Q-10432 Peña.pdf", "application/pdf", "%PDF-1.7"]]);
    } finally {
      rmSync(folder, { recursive: true });
    }
  });

  it("keeps every line short enough for a mail server", () => {
    for (const line of draft.split("\r\n")) expect(line.length).toBeLessThanOrEqual(120);
  });
});

describe("the message with a quote", () => {
  it("answers in the same thread and says what to know before ordering", () => {
    expect(emailSubject(TYPICAL)).toBe("Re: parts for tmrw (quote Q-10432)");
    expect(emailSubject({ ...TYPICAL, sourceTitle: "RE: Fwd: parts" })).toBe("Re: parts (quote Q-10432)");
    expect(emailSubject({ ...TYPICAL, channel: "text" })).toBe("Quote Q-10432, Harlem Road school");
    const message = quoteMessage(TYPICAL, BRAND);
    expect(message).toContain("Mike,\n\nYour quote is attached: 6 lines, $2,642.39 with tax, good through Feb 11.");
    expect(message).toContain("Line 3 is a substitute.");
    expect(message).toContain("Line 6, ECB142G-HD-208/230-60: special order, 9 days.");
    expect(message).toContain("1 item you asked for is not on this quote.");
    expect(message).toContain("Renee Kowalczyk\nPecatonica Supply Co.");
  });

  it("says in their words where a price is not what they hoped for, and nothing about why", () => {
    const held = (...from: QuoteLine["recoveredFrom"][]) =>
      quoteMessage(quoteOf(from.map((recoveredFrom, i) => ({ ...ONE_LINE.lines[0], position: i + 1, recovered: 4, recoveredFrom }))), BRAND);
    expect(held(undefined, "requested", "tier", "requested", "last-paid")).toContain(
      "I could not get to your price on lines 2 and 4; the quote shows what I can do.\nLine 5 costs more than last time.",
    );
    expect(held("requested", "last-paid", "last-paid")).toContain("your price on line 1;");
    expect(held("requested", "last-paid", "last-paid")).toContain("Lines 2 and 3 cost more than last time.");
    expect(held("requested")).not.toMatch(/floor|margin|cost|manager|allow/i);
    expect(held(undefined, "tier")).not.toMatch(/your price|last time/);
  });

  it("asks for a PO when there is none and greets someone with no name", () => {
    const message = quoteMessage(quoteOf(ONE_LINE.lines, { po: null, contact: null }), BRAND);
    expect(message.startsWith("Hello,")).toBe(true);
    expect(message).toContain("reply with your PO number");
  });
});

describe("text", () => {
  it("spells out what the fonts cannot draw", () => {
    expect(printable("1\u2153\u2033 pipe \u2192 6\u2032 \u{1f527} \u2126")).toBe("1-1/3\" pipe to 6' ohm");
    expect(printable("Ma\u00f1ana \u00bd\u2033 \u201cok\u201d")).toBe("Ma\u00f1ana \u00bd\" \u201cok\u201d");
    expect(plainAscii("1\u00bd\u2033 90\u00b0 \u201cok\u201d \u2013 caf\u00e9\u2122")).toBe("1-1/2\" 90 deg \"ok\" - cafe");
  });

  it("wraps within the width and breaks long part numbers at a hyphen", () => {
    const lines = wrapText("ALLEN-BRADLEY-1769-L33ER-COMPACTLOGIX-CONTROLLER in stock", 120, 9);
    for (const each of lines) expect(textWidth(each, 9)).toBeLessThanOrEqual(120);
    expect(lines[0].endsWith("-")).toBe(true);
    expect(lines.join("").replace(/ /g, "")).toBe("ALLEN-BRADLEY-1769-L33ER-COMPACTLOGIX-CONTROLLERinstock");
    expect(wrapText("", 100, 9)).toEqual([""]);
  });

  it("makes file names every system takes", () => {
    expect(safeFileName('A/C "R" Us: <best>?')).toBe("A C R Us best");
    expect(safeFileName("...")).toBe("file");
    expect(quoteFileName({ ...ONE_LINE, revision: 2 }, "pdf")).toBe("Q-10432 rev 2 Dorsey Mechanical.pdf");
  });

  it("encodes long files without running out of stack", () => {
    const data = Uint8Array.from({ length: 300_000 }, (_, i) => i % 256);
    expect(base64(data)).toBe(Buffer.from(data).toString("base64"));
  });
});

describe("a company's accent", () => {
  it("always leaves labels and totals readable", () => {
    for (const accent of ["#3450b5", "#ffd400", "#000000", "#c8102e", "#e8f0ff", "#0f5132", "nonsense"]) {
      const { label, strong, accent: used } = formInks(accent);
      expect(contrast(label, "#ffffff"), accent).toBeGreaterThanOrEqual(READABLE);
      expect(contrast(strong, "#ffffff"), accent).toBeGreaterThanOrEqual(READABLE);
      expect(used).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});

describe("an uploaded logo", () => {
  /** A picture with one dark block in it, on white or on nothing. */
  function picture(width: number, height: number, background: number[], block?: [x: number, y: number, w: number, h: number]) {
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const inside = block && x >= block[0] && x < block[0] + block[2] && y >= block[1] && y < block[1] + block[3];
        data.set(inside ? [30, 60, 120, 255] : background, (y * width + x) * 4);
      }
    }
    return { data, width, height } as ImageData;
  }

  it("is cut to what is drawn, whether it stands on white or on nothing", () => {
    const area = { left: 10, top: 4, width: 20, height: 6 };
    expect(inkedArea(picture(64, 32, [255, 255, 255, 255], [10, 4, 20, 6]))).toEqual(area);
    expect(inkedArea(picture(64, 32, [0, 0, 0, 0], [10, 4, 20, 6]))).toEqual(area);
  });

  it("is refused when there is nothing on it", () => {
    expect(inkedArea(picture(64, 32, [255, 255, 255, 255]))).toBeNull();
  });
});
