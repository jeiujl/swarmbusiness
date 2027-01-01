import { describe, expect, it } from "vitest";
import { runEngine } from "@/lib/engine";
import { readDocument, readText } from "@/lib/intake";
import { zip } from "@/lib/export/zip";
import type { EngineResult } from "@/lib/types";

/** Messages the way some programs leave them: the order in the other version, in a picture, or without its headers. */

const NOW = new Date("2027-01-12T10:30");
const HEAD = ["From: Gary Lund <gary@lundelectric.example>", "Subject: order", "MIME-Version: 1.0"];

const mail = (...rows: string[]) => rows.join("\r\n");
const parts = (type: string, ...each: string[][]) => mail(...HEAD, `Content-Type: multipart/${type}; boundary="edge"`, "", ...each.flatMap((part) => ["--edge", ...part]), "--edge--", "");
const text = (...rows: string[]) => ["Content-Type: text/plain; charset=utf-8", "", ...rows];
const html = (...rows: string[]) => ["Content-Type: text/html; charset=utf-8", "", ...rows];

async function textOf(content: string | Uint8Array<ArrayBuffer>, name = "order.eml"): Promise<string> {
  const read = await readDocument(new File([content], name), NOW);
  if (!read.ok) throw new Error(`${read.title} ${read.help}`);
  return read.doc.text;
}
const read = (said: string): EngineResult => runEngine({ text: said, receivedAt: NOW.toISOString() });
const linesOf = ({ lines }: EngineResult) => lines.map(({ qty, match, issues }) => (match ? `${qty} ${match.skuId}` : issues[0].message));

/** The first bytes of a picture of this size, and nothing worth seeing behind them. */
function png(width: number, height: number, size: number): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(size);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  new DataView(bytes.buffer).setUint32(16, width);
  new DataView(bytes.buffer).setUint32(20, height);
  return bytes;
}
function jpeg(width: number, height: number, size: number): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(size);
  bytes.set([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xc0, 0, 17, 8]);
  new DataView(bytes.buffer).setUint16(25, height);
  new DataView(bytes.buffer).setUint16(27, width);
  return bytes;
}
const pasted = (bytes: Uint8Array, name = "image001.png") => [
  `Content-Type: image/${name.endsWith("png") ? "png" : "jpeg"}; name="${name}"`, `Content-ID: <${name}@01DC78A1>`, `Content-Disposition: inline; filename="${name}"`, "Content-Transfer-Encoding: base64", "",
  Buffer.from(bytes).toString("base64").replace(/.{76}/g, "$&\r\n"),
];

describe("an HTML version that says more than the plain one", () => {
  const LIST = html("<p>Please send</p><ul><li>10 QO120</li><li>4 QO230</li></ul><p>Gary</p>");
  it.each([
    ["a stub", ["This message is in HTML. Open it in your browser."]],
    ["the words around the list only", ["Please send", "", "Gary"]],
    ["a link to it", ["View this email in your browser: https://mail.example/v/8841"]],
  ])("is read when the plain one has %s", async (_, rows) => {
    expect(linesOf(read(await textOf(parts("alternative", text(...rows), LIST))))).toEqual(["10 SQD-QO120", "4 SQD-QO230"]);
  });

  it("is left alone when the plain one says the same", async () => {
    const said = await textOf(parts("alternative", text("Hi Renee, please send", "", "* 10 QO120", "* 4 QO230", "", "Gary Lund, 815-555-0142"), html("<p>Hi Renee, please send</p><ol><li>10 QO120</li><li>4 QO230</li></ol><p>Gary Lund, <b>815-555-0142</b></p><p>Lund Electric</p>")));
    expect(said).toContain("* 10 QO120");
  });
});

describe("a calendar file", () => {
  const INVITE = ['Content-Type: text/calendar; name="invite.ics"', 'Content-Disposition: attachment; filename="invite.ics"', "", "BEGIN:VCALENDAR", "SUMMARY:Pick up 10 QO120", "END:VCALENDAR"];
  it("is asked about when nothing else says what they want", async () => {
    const said = await textOf(parts("mixed", text("Order is in the invite"), INVITE));
    expect(said).toContain("[Attached: invite.ics, not read: a calendar file]");
    expect(linesOf(read(said))).toEqual(["We could not read invite.ics, a calendar file. The order may be in it."]);
  });

  it("is only named beside an order", async () => {
    const { lines, remarks } = read(await textOf(parts("mixed", text("2 QO230 and 2 QO120, Dustin picks up Friday at 7."), INVITE)));
    expect(lines).toHaveLength(2);
    expect(remarks.map(({ topic }) => topic)).toContain("papers");
  });

  it("is named when it is dropped by itself", async () => {
    await expect(textOf("BEGIN:VCALENDAR\r\nSUMMARY:Pick up 10 QO120\r\nEND:VCALENDAR", "invite.ics")).rejects.toThrow("This is a calendar file.");
  });
});

describe("a saved message that lost its headers", () => {
  it.each([
    ["none at all", "10 QO120\n4 QO230\n"],
    ["a greeting first", "Hi,\n\n10 QO120\n4 QO230\n"],
    ["the first item above an empty row", "10 QO120\n\n4 QO230\n"],
    ["words with a colon first", "Need: 10 QO120\n\n4 QO230\n"],
    ["old line ends", "10 QO120\r4 QO230\r"],
  ])("is read as text: %s", async (_, said) => {
    expect(linesOf(read(await textOf(said)))).toEqual(["10 SQD-QO120", "4 SQD-QO230"]);
  });

  it("still has its headers when only the line ends are old", async () => {
    expect(await textOf("From: Gary <gary@lundelectric.example>\rSubject: order\r\r10 QO120\r4 QO230\r")).toBe("10 QO120\n4 QO230");
  });

  it("says so when there is really nothing in it", async () => {
    await expect(textOf(mail(...HEAD, "", ""))).rejects.toThrow("This email has no text in it.");
  });
});

describe("a part that is not in the code it claims", () => {
  it("is read as it stands", async () => {
    expect(await textOf(mail(...HEAD, "Content-Type: text/plain", "Content-Transfer-Encoding: base64", "", "10 QO120", "4 QO230", ""))).toBe("10 QO120\n4 QO230");
  });
});

describe("a picture inside a message", () => {
  const withPicture = (bytes: Uint8Array, { name, body = "2 cans of WD-40, plus everything on this list:", shown = "" }: { name?: string; body?: string; shown?: string } = {}) =>
    textOf(parts("related", html(`<p>${body}</p><p><img${shown} src="cid:${name ?? "image001.png"}@01DC78A1"></p><p>Kathy</p>`), pasted(bytes, name)));

  it.each([
    ["a list of ten rows, in few bytes", png(285, 254, 21_463)],
    ["a list of five rows", png(268, 139, 12_760)],
    ["a screenshot at twice the size", png(570, 508, 61_494)],
    ["a photo", jpeg(1200, 900, 180_000)],
  ])("is asked about when a list fits on it: %s", async (_, bytes) => {
    const name = bytes[0] === 0xff ? "image001.jpg" : "image001.png";
    const said = await withPicture(bytes, { name });
    expect(said).toContain(`[Attached: ${name}, not read: a picture]`);
    expect(linesOf(read(said)).at(-1)).toMatch(/^We could not read image001\.(?:png|jpg), a picture\. /);
  });

  it.each([
    ["a dot that counts who opens it", png(1, 1, 68)],
    ["an icon", png(32, 32, 1_900)],
    ["a logo", png(180, 60, 9_000)],
    ["a heavy logo", png(200, 70, 48_000)],
  ])("is no news: %s", async (_, bytes) => {
    expect(await withPicture(bytes)).not.toMatch(/image001/);
  });

  it.each([
    ["a banner", png(600, 180, 40_000)],
    ["a list of three rows, or a logo", png(249, 93, 7_963)],
  ])("is named, and no question, when nobody can tell: %s", async (_, bytes) => {
    const said = await withPicture(bytes);
    expect(said).toContain("[Picture in the message: image001.png]");
    expect(read(said).lines).toHaveLength(1);
  });

  it("is as large as the message shows it", async () => {
    expect(await withPicture(png(1200, 480, 60_000), { shown: ' width="180" height="72"' })).not.toMatch(/image001/);
    expect(await withPicture(png(1200, 480, 60_000))).toContain("[Attached: image001.png, not read: a picture]");
  });

  it("stands in the message when the message draws it, whatever it is marked as", async () => {
    const marked = pasted(png(220, 60, 9_000)).map((row) => row.replace("inline", "attachment"));
    const said = await textOf(parts("related", html('<p>2 QO120</p><p>Greg Sato</p><img src="cid:image001.png@01DC78A1">'), marked));
    expect(said).not.toMatch(/image001/);
    expect(await textOf(parts("mixed", text("2 QO120, and see the label"), marked))).toContain("[Attached: image001.png, not read: a picture]");
  });

  it("is a logo when its name says so", async () => {
    expect(await withPicture(png(400, 300, 30_000), { name: "company-logo.png" })).toContain("[Picture in the message: company-logo.png]");
  });

  it("is told apart the same way in a message that was pasted with its source", () => {
    const source = (bytes: Uint8Array) => parts("related", html("<p>2 QO120, and the list below</p>"), pasted(bytes));
    expect(readText(source(png(285, 254, 21_463)), NOW).text).toContain("[Attached: image001.png, not read");
    expect(readText(source(png(180, 60, 9_000)), NOW).text).not.toMatch(/image001/);
  });
});

describe("a file called .xls", () => {
  it.each([
    ["a web page", "<html><body><table><tr><td>Part</td><td>Qty</td></tr><tr><td>QO120</td><td>10</td></tr><tr><td>QO230</td><td>4</td></tr></table></body></html>"],
    ["plain cells", "Part\tQty\r\nQO120\t10\r\nQO230\t4\r\n"],
  ])("is read when it is really %s, as many programs write it", async (_, holds) => {
    expect(linesOf(read(await textOf(holds, "export.xls")))).toEqual(["10 SQD-QO120", "4 SQD-QO230"]);
  });

  it("is still the old format when it is neither", async () => {
    await expect(textOf('<?xml version="1.0"?><Workbook><Cell>10 QO120</Cell></Workbook>', "export.xls")).rejects.toThrow("This is the old Excel format.");
    await expect(textOf(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0, 0, 0, 0]), "export.xls")).rejects.toThrow("This is the old Excel format.");
  });
});

describe("an archive with a PDF in it", () => {
  it("is an archive, and no scan", async () => {
    const packed = new Uint8Array(zip([{ name: "E-101.pdf", data: new TextEncoder().encode("%PDF-1.7\n1 0 obj\n<<>>\nendobj\n") }]));
    await expect(textOf(packed, "drawings.zip")).rejects.toThrow("This is a zip archive.");
  });
});
