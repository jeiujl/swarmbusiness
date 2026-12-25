import { unescaped } from "@/lib/intake/html";
import { scanXml } from "@/lib/intake/xml";
import type { Zip } from "@/lib/intake/zip";

/** Word files as text: one row per paragraph, and tables with tabs between their cells. */

export const isWordFile = (zip: Zip): boolean => zip.has("word/document.xml");

export function wordText(xml: string): string {
  let out = "";
  /** The rows of the table being read, and how deep it is nested in others. */
  let depth = 0;
  let cells: string[] = [];
  let cell = "";
  /** Old versions of Word get a second copy of every text box. */
  let copies = 0;
  const write = (text: string) => {
    if (copies > 0) return;
    if (depth > 0) cell += text;
    else out += text;
  };
  scanXml(xml, ({ name, kind, attribute }, before) => {
    switch (name) {
      case "Fallback":
        copies += kind === "open" ? 1 : kind === "close" ? -1 : 0;
        break;
      case "t":
        if (kind === "close") write(unescaped(before));
        break;
      case "tab":
        // Also used to say where tab stops are, and then it has a position.
        if (kind === "empty" && attribute("w:pos") === null) write(depth > 0 ? " " : "\t");
        break;
      case "br":
      case "cr":
        if (kind !== "close") write(depth > 0 ? " " : "\n");
        break;
      case "noBreakHyphen":
        if (kind !== "close") write("-");
        break;
      case "p":
        if (kind !== "open") write(depth > 0 ? " " : "\n");
        break;
      case "tbl":
        if (kind === "open") depth++;
        if (kind === "close") depth = Math.max(0, depth - 1);
        break;
      case "tr":
        if (depth === 1 && kind === "close") {
          out += `${cells.join("\t").trimEnd()}\n`;
          cells = [];
        }
        break;
      case "tc":
        if (depth === 1 && kind === "close") {
          cells.push(cell.replace(/\s+/g, " ").trim());
          cell = "";
        }
        break;
    }
  });
  return out.replace(/[ \t]+(?=\n)/g, "").replace(/\n{3,}/g, "\n\n").trim();
}

/** The letterhead, which may be the only place that says who they are, and then the document. */
export async function wordFileText(zip: Zip): Promise<string> {
  const heads: string[] = [];
  for (const name of zip.names.filter((n) => /^word\/header\d*\.xml$/.test(n)).sort()) {
    const text = wordText((await zip.text(name)) ?? "");
    if (text && !heads.includes(text)) heads.push(text);
  }
  const body = wordText((await zip.text("word/document.xml")) ?? "");
  return [...heads, body].filter(Boolean).join("\n\n");
}
