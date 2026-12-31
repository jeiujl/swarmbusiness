import { describe, expect, it } from "vitest";
import { runEngine } from "@/lib/engine";
import { readDocument, readText } from "@/lib/intake";
import { isUnclear, noMatchOf } from "@/lib/no-match";
import type { EngineResult, SourceDoc } from "@/lib/types";

/** What came along with a message: read under its own name, or asked about. Never lost, and never goods by its name. */

const NOW = new Date("2027-01-12T10:30");

interface Attachment {
  name: string;
  type?: string;
  /** Text, or the bytes. */
  holds: string | Uint8Array;
  inline?: boolean;
}

const base64 = (holds: Attachment["holds"]) => Buffer.from(holds).toString("base64").replace(/.{76}/g, "$&\r\n");

/** A message the way a mail program saves it. */
function message(body: string, files: Attachment[], subject = "Order for Harlem Rd"): string {
  return [
    "From: Mike Torres <mike@torres.example>",
    "To: counter@pecatonicasupply.example",
    `Subject: ${subject}`,
    "Date: Tue, 12 Jan 2027 09:14:00 -0600",
    "Message-ID: <1@torres.example>",
    "MIME-Version: 1.0",
    'Content-Type: multipart/mixed; boundary="edge"',
    "",
    ...(body ? ["--edge", "Content-Type: text/plain; charset=utf-8", "", body] : []),
    ...files.flatMap(({ name, type = "application/octet-stream", holds, inline }) => [
      "--edge",
      `Content-Type: ${type}; name="${name}"`,
      `Content-Disposition: ${inline ? "inline" : "attachment"}; filename="${name}"`,
      "Content-Transfer-Encoding: base64",
      "",
      base64(holds),
    ]),
    "--edge--",
    "",
  ].join("\r\n");
}

async function opened(...of: Parameters<typeof message>): Promise<SourceDoc> {
  const read = await readDocument(new File([message(...of)], "order.eml", { type: "message/rfc822" }), NOW);
  if (!read.ok) throw new Error(read.title);
  return read.doc;
}

const read = ({ text, from, title, receivedAt }: SourceDoc): EngineResult => runEngine({ text, from, subject: title, receivedAt });

/** Count and item of every line, or its words and what is asked about it. */
const linesOf = ({ lines }: EngineResult) =>
  lines.map(({ qty, match, source, issues }) => (match ? `${qty} ${match.skuId}` : `${source.text}: ${issues[0].message}`));

const OLD_EXCEL = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, ...new Array(600).fill(0)]);
const photo = (size: number) => new Uint8Array(size).fill(0x5a).map((byte, i) => [0xff, 0xd8, 0xff, 0xe0][i] ?? byte);

describe("a file nobody can read", () => {
  it("stands in the text with the reason, and is asked about", async () => {
    const doc = await opened("Please order the attached.\n\nThanks\nMike", [{ name: "po.xls", holds: OLD_EXCEL }]);
    expect(doc.text).toContain("[Attached: po.xls, not read: the old Excel format]");
    const result = read(doc);
    expect(linesOf(result)).toEqual(["po.xls: We could not read po.xls, the old Excel format. The order may be in it."]);
    expect(noMatchOf(result.lines[0])).toBe("unread");
    expect(isUnclear(result.lines[0])).toBe(true);
  });

  it("does not hide among the goods that were read", async () => {
    const doc = await opened("4 QO120 and the rest is on the list\n\nMike Torres\n815-555-0142", [{ name: "rest of list.wps", holds: new Uint8Array(900) }]);
    expect(linesOf(read(doc))).toEqual(["4 SQD-QO120", "rest of list.wps: We could not read rest of list.wps, a .wps file. The order may be in it."]);
  });

  it("may be a price list nobody could go through, and does not keep the order from being read", async () => {
    const prices = Array.from({ length: 1_501 }, (_, i) => `QO${i},${i}.50`).join("\n");
    const doc = await opened("4 QO120, our prices are attached", [{ name: "prices.csv", type: "text/csv", holds: prices }]);
    expect(doc.text).toContain("[Attached: prices.csv, not read: more than 1,500 rows]");
    expect(linesOf(read(doc))).toEqual(["4 SQD-QO120", "prices.csv: We could not read prices.csv, more than 1,500 rows. The order may be in it."]);
  });

  it("is no part of the signature it follows", async () => {
    const { ignored } = read(await opened("4 QO120\n\nThanks\nMike", [{ name: "po.xls", holds: OLD_EXCEL }]));
    expect(ignored).toHaveLength(1);
    expect(ignored[0].reason).toBe("Signature");
  });

  it("may be all there is", async () => {
    const result = read(await opened("", [{ name: "IMG_2031.jpg", type: "image/jpeg", holds: photo(90_000) }], "PO 4471 for Harlem Rd"));
    expect(linesOf(result)).toEqual(["IMG_2031.jpg: We could not read IMG_2031.jpg, a picture. The order may be in it."]);
    expect(result.header.po?.value).toBe("4471");
  });

  it("is one question for a whole set of photos", async () => {
    const photos = [1, 2, 3].map((n) => ({ name: `IMG_203${n}.jpg`, type: "image/jpeg", holds: photo(90_000) }));
    expect(linesOf(read(await opened("see photos, need these today", photos))).at(-1)).toBe(
      "IMG_2031.jpg: We could not read IMG_2031.jpg and 2 more pictures. The order may be in them.",
    );
  });

  it("answers where the thing they point at can be seen", async () => {
    const result = read(await opened("need 2 of the one in the photo", [{ name: "label.jpg", type: "image/jpeg", holds: photo(90_000) }]));
    expect(result.lines).toHaveLength(1);
    expect(result.lines[0]).toMatchObject({ qty: 2, match: null });
    expect(result.lines[0].issues[0].message).toBe("We could not read label.jpg, a picture. What they want is in it.");
  });

  it("is no second question beside the words that point at it", async () => {
    const extra = { name: "extra.xls", holds: OLD_EXCEL };
    const photos = [1, 2].map((n) => ({ name: `IMG_203${n}.jpg`, type: "image/jpeg", holds: photo(90_000) }));
    expect(linesOf(read(await opened("4 QO120 plus the attached list", [extra])))).toEqual([
      "4 SQD-QO120",
      "the attached: We could not read extra.xls, the old Excel format. What they want is in it.",
    ]);
    expect(linesOf(read(await opened("4 QO120 and the one in the picture", [extra, ...photos])))).toEqual([
      "4 SQD-QO120",
      "the one in the picture: We could not read IMG_2031.jpg and 1 more picture. What they want is in one of them.",
      "extra.xls: We could not read extra.xls, the old Excel format. The order may be in it.",
    ]);
  });

  it("is a question when it is a drawing and nothing else says what they want", async () => {
    const drawing = { name: "E-101 lighting.dwg", holds: new Uint8Array(900) };
    expect(read(await opened("Please quote", [drawing])).lines).toHaveLength(1);
    const { lines, remarks } = read(await opened("4 QO120", [drawing]));
    expect(lines).toHaveLength(1);
    expect(remarks.map(({ topic }) => topic)).toEqual(["papers"]);
  });

  it("is told apart from a paper that only goes with the order", async () => {
    const { lines, remarks } = read(await opened("4 QO120", [{ name: "Tax_Exempt_Cert.jpg", type: "image/jpeg", holds: photo(90_000) }]));
    expect(lines).toHaveLength(1);
    expect(remarks).toHaveLength(1);
  });

  it("is no question in a sales letter", async () => {
    const { lines } = read(await opened(
      "Hi there,\n\nOur platform helps distributors like you win more bids. Book a demo this week.\n\nUnsubscribe here.",
      [{ name: "brochure.key", holds: new Uint8Array(900) }],
      "Grow your sales",
    ));
    expect(lines).toEqual([]);
  });

  it("is told apart from a page of a file that was read", () => {
    const { lines } = runEngine({ text: "4 QO120\n2 QO230\n\n[Page 2, not read: a picture]", receivedAt: NOW.toISOString() });
    expect(lines).toHaveLength(3);
    expect(lines[2].source.text).toBe("Page 2");
    expect(lines[2].issues[0].message).toBe("We could not read page 2, a picture. Part of the order may be on it.");
  });
});

describe("a picture in the message itself", () => {
  const logo = { name: "image001.png", type: "image/png", holds: photo(40_000), inline: true };

  it("is most often a logo, so it is mentioned and holds nothing up", async () => {
    const doc = await opened("4 QO120", [logo]);
    expect(doc.text).toContain("[Picture in the message: image001.png]");
    const { lines, remarks } = read(doc);
    expect(lines).toHaveLength(1);
    expect(remarks.map(({ topic, start, end }) => [topic, doc.text.slice(start, end)])).toEqual([["goods", "Picture in the message: image001.png"]]);
  });

  it("is mentioned once, however many a signature has", async () => {
    const signature = [1, 2, 3, 4].map((n) => ({ ...logo, name: `image00${n}.png` }));
    const { lines, remarks, ignored } = read(await opened("4 QO120", signature));
    expect([lines.length, remarks.length]).toEqual([1, 1]);
    expect(ignored.map(({ reason }) => reason)).toEqual(Array(3).fill("Another picture in the message"));
  });

  it.each([
    ["the way a phone names its photos", { ...logo, name: "image0.jpeg", type: "image/jpeg" }],
    ["too large for a logo", { ...logo, holds: photo(400_000) }],
  ])("is asked about when it is %s", async (_, picture) => {
    expect(read(await opened("4 QO120", [picture])).lines).toHaveLength(2);
  });
});

describe("a file that was read", () => {
  it("is never goods by its name", async () => {
    const doc = await opened("Order attached.", [{ name: "12 QO120 breakers.csv", type: "text/csv", holds: "QTY,PART\n3,QO230\n5,HOM120" }]);
    expect(linesOf(read(doc))).toEqual(["3 SQD-QO230", "5 SQD-HOM120"]);
  });

  it("answers the words that point at it", async () => {
    const list = { name: "extra.csv", type: "text/csv", holds: "QTY,PART\n3,QO230\n5,HOM120" };
    expect(linesOf(read(await opened("4 QO120 plus the attached list", [list])))).toEqual(["4 SQD-QO120", "3 SQD-QO230", "5 SQD-HOM120"]);
  });

  it("may give the PO number by its name", async () => {
    const doc = await opened("Order attached.", [{ name: "PO 4471.csv", type: "text/csv", holds: "QTY,PART\n3,QO230" }]);
    expect(read(doc).header.po?.value).toBe("4471");
  });

  it.each([
    ["as a phone quotes it", "> ", "On Mon, Jan 11, 2027 at 3:02 PM Renee Kowalczyk <renee@pecatonicasupply.example> wrote:"],
    ["as Outlook quotes it", "", "From: Renee Kowalczyk <renee@pecatonicasupply.example>\nSent: Monday, January 11, 2027 3:02 PM\nTo: Mike Torres <mike@torres.example>\nSubject: Your quote\n"],
  ])("belongs to the newest message, with an older one in between, %s", async (_, mark, header) => {
    const older = ["Hi Mike, here is your price:", "12 QO120 at 6.10", "2 QO2100 at 41.00", "Renee"].map((row) => mark + row);
    const thread = ["Please send what is on the attached.", "", "Thanks", "Mike", "", header, ...older].join("\n");
    const result = read(await opened(thread, [{ name: "list.csv", type: "text/csv", holds: "QTY,PART\n3,QO230\n5,HOM120" }]));
    expect(linesOf(result)).toEqual(["3 SQD-QO230", "5 SQD-HOM120"]);
  });

  it("comes along when it was attached to a message that was attached", async () => {
    const inner = message("See attached list", [{ name: "list.csv", type: "text/csv", holds: "QTY,PART\n3,QO230" }], "List");
    const doc = await opened("Please quote this.", [{ name: "List.eml", type: "message/rfc822", holds: inner }]);
    expect(linesOf(read(doc))).toEqual(["3 SQD-QO230"]);
  });

  it("is left out when it is a business card or an invitation", async () => {
    const doc = await opened("4 QO120", [
      { name: "Mike Torres.vcf", type: "text/vcard", holds: "BEGIN:VCARD\nTEL;TYPE=CELL:815-555-0142\nADR:;;2210 Harrison Ave;Rockford\nEND:VCARD" },
      { name: "invite.ics", type: "text/calendar", holds: "BEGIN:VCALENDAR\nDTSTART:20270114T090000\nSUMMARY:12 panels walk-through\nEND:VCALENDAR" },
    ]);
    expect(doc.text).toBe("4 QO120");
  });

  it("is asked about when it holds no text", async () => {
    expect(linesOf(read(await opened("4 QO120", [{ name: "list.txt", type: "text/plain", holds: "  \n " }])))).toEqual([
      "4 SQD-QO120",
      "list.txt: We could not read list.txt, a file without text. The order may be in it.",
    ]);
  });
});

describe("the source of a message, pasted", () => {
  it("says which files a paste cannot bring along", () => {
    const { text } = readText(message("Please order the attached.", [{ name: "po.pdf", type: "application/pdf", holds: "%PDF-1.4" }]), NOW);
    expect(text).toContain("[Attached: po.pdf, not read]");
    expect(linesOf(runEngine({ text, receivedAt: NOW.toISOString() }))).toEqual(["po.pdf: We could not read po.pdf. The order may be in it."]);
  });
});

describe("words somebody wrote", () => {
  it.each(["Attached: 4 QO120", "[4 QO120]", "Attached: 4 QO120 breakers and 2 QO230"])("are read as goods: %s", (text) => {
    expect(runEngine({ text, receivedAt: NOW.toISOString() }).lines[0]).toMatchObject({ qty: 4, match: { skuId: "SQD-QO120" } });
  });
});
