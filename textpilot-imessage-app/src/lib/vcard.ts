import { SITE } from "@/content/site";

/*
 * vCard 3.0 (RFC 2426). iOS is fussy: lines end in CRLF, no line is longer than
 * 75 octets, and a photo is one base64 value folded across many lines.
 */

const CRLF = "\r\n";
const bytes = new TextEncoder();

/** Commas, semicolons, backslashes and line breaks mean something to vCard, so text has to escape them. */
export const escapeText = (s: string) => s.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");

/** Breaks a long line into several, each continuation starting with a space. Never cuts a character in half. */
export function fold(line: string): string {
  const lines: string[] = [];
  let current = "";
  let size = 0;
  for (const char of line) {
    const width = bytes.encode(char).length;
    if (size + width > 75) {
      lines.push(current);
      current = " ";
      size = 1;
    }
    current += char;
    size += width;
  }
  return [...lines, current].join(CRLF);
}

const vcard = (lines: string[]) => ["BEGIN:VCARD", "VERSION:3.0", ...lines, "END:VCARD"].map((l) => fold(l) + CRLF).join("");

/** The whole contact, photo included. This is what "Add to Contacts" opens. */
export function contactCard({ url, photo }: { url: string; photo: Uint8Array }): string {
  return vcard([
    `N:;${escapeText(SITE.name)};;;`,
    `FN:${escapeText(SITE.name)}`,
    `ORG:${escapeText(SITE.name)}`,
    // Files the contact under its name, as iOS does for a business.
    "X-ABShowAs:COMPANY",
    `TEL;TYPE=CELL:${SITE.phone}`,
    `EMAIL;TYPE=INTERNET:${escapeText(SITE.email)}`,
    `URL:${url}`,
    `NOTE:${escapeText("Text me the way you’d text a friend. This is a demo number, so messages to it won’t arrive yet.")}`,
    `PHOTO;ENCODING=b;TYPE=PNG:${Buffer.from(photo).toString("base64")}`,
  ]);
}

/** Just enough to save the number. Every character makes the QR code denser and harder to scan. */
export const compactCard = () => vcard([`N:;${SITE.name}`, `FN:${SITE.name}`, `TEL:${SITE.phone}`]);
