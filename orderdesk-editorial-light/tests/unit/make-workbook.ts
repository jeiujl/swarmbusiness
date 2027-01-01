import { zip } from "@/lib/export/zip";

/** A small Excel file with these tabs, each cell as text. */
export function workbook(tabs: { name: string; rows: string[][]; hidden?: boolean }[]): Uint8Array<ArrayBuffer> {
  const safe = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
  const column = (i: number) => String.fromCharCode(65 + i);
  const sheet = (rows: string[][]) =>
    `<worksheet><sheetData>${rows
      .map((row, i) => `<row r="${i + 1}">${row.map((cell, k) => (cell ? `<c r="${column(k)}${i + 1}" t="inlineStr"><is><t>${safe(cell)}</t></is></c>` : "")).join("")}</row>`)
      .join("")}</sheetData></worksheet>`;
  const files: Record<string, string> = {
    "xl/workbook.xml": `<workbook><sheets>${tabs.map(({ name, hidden }, i) => `<sheet name="${safe(name)}" sheetId="${i + 1}"${hidden ? ' state="hidden"' : ""} r:id="r${i + 1}"/>`).join("")}</sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<Relationships>${tabs.map((_, i) => `<Relationship Id="r${i + 1}" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}</Relationships>`,
    ...Object.fromEntries(tabs.map(({ rows }, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheet(rows)])),
  };
  return new Uint8Array(zip(Object.entries(files).map(([name, text]) => ({ name, data: new TextEncoder().encode(text) }))));
}
