import { unescaped } from "@/lib/intake/html";

/** The little XML reading that spreadsheets and Word files need: tags and the text between them, in order. */

export interface XmlTag {
  /** Without its prefix: "t" for "w:t". */
  name: string;
  kind: "open" | "close" | "empty";
  attribute: (name: string) => string | null;
}

/**
 * Calls back for every tag, with the text that stood before it. Works on files
 * of many megabytes, because it only ever looks for the next bracket.
 */
export function scanXml(xml: string, visit: (tag: XmlTag, before: string) => void) {
  let at = 0;
  while (at < xml.length) {
    const open = xml.indexOf("<", at);
    if (open < 0) return;
    const before = xml.slice(at, open);
    if (xml.startsWith("<!--", open)) {
      const end = xml.indexOf("-->", open);
      at = end < 0 ? xml.length : end + 3;
      continue;
    }
    const end = xml.indexOf(">", open);
    if (end < 0) return;
    at = end + 1;
    const first = xml[open + 1];
    if (first === "?" || first === "!") continue;
    const closes = first === "/";
    const empty = xml[end - 1] === "/";
    const inside = xml.slice(open + (closes ? 2 : 1), empty ? end - 1 : end);
    const space = inside.search(/\s/);
    const full = space < 0 ? inside : inside.slice(0, space);
    visit(
      {
        name: full.slice(full.indexOf(":") + 1),
        kind: closes ? "close" : empty ? "empty" : "open",
        attribute: (name) => {
          const found = new RegExp(`(?:^|\\s)${name}\\s?=\\s?(?:"([^"]*)"|'([^']*)')`).exec(space < 0 ? "" : inside.slice(space));
          return found ? unescaped(found[1] ?? found[2]) : null;
        },
      },
      before,
    );
  }
}
