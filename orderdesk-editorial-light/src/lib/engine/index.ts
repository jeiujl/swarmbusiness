import { DEMO_BOOK } from "@/lib/book";
import type { Book, EngineInput, EngineResult, OrderLine, StageReport } from "@/lib/types";

/**
 * STUB. Reads "12 QO120" style lines only, so the rest of the app has something
 * real to render while the engine is being written. The engine agent replaces
 * this file; the signature stays.
 */
export function runEngine(input: EngineInput, book: Book = DEMO_BOOK): EngineResult {
  const bare = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const byMpn = new Map(book.skus.map((sku) => [bare(sku.mpn), sku]));
  const lines: OrderLine[] = [];

  let offset = 0;
  for (const row of input.text.split("\n")) {
    const found = /^\s*(\d+)\s*(?:ea|x|pcs)?\s+(.+?)\s*$/i.exec(row);
    const sku = found && found[2].split(/\s+/).map(bare).map((t) => byMpn.get(t)).find(Boolean);
    if (found && sku) {
      const start = offset + row.search(/\S/);
      const end = offset + row.trimEnd().length;
      const qtyStart = offset + row.indexOf(found[1]);
      const itemStart = offset + row.indexOf(found[2]);
      lines.push({
        id: `L${lines.length + 1}`,
        source: {
          start,
          end,
          text: input.text.slice(start, end),
          parts: [
            { kind: "qty", start: qtyStart, end: qtyStart + found[1].length },
            { kind: "item", start: itemStart, end: itemStart + found[2].length },
          ],
        },
        qty: Number(found[1]),
        written: { qty: Number(found[1]), unit: null },
        conversion: null,
        requestedPrice: null,
        match: {
          skuId: sku.id,
          confidence: 97,
          method: "part-number",
          evidence: [`Part number ${sku.mpn} matches exactly`],
        },
        crossedFrom: null,
        alternatives: [],
        band: "high",
        noSubs: false,
        substitute: null,
        issues: [],
      });
    }
    offset += row.length + 1;
  }

  const domain = input.from?.email?.split("@")[1]?.toLowerCase();
  const customerId =
    input.customerId !== undefined
      ? input.customerId
      : (book.customers.find((c) => domain && c.domains.includes(domain))?.id ?? null);

  const stages: StageReport[] = (["read", "match", "stock", "substitute", "margin"] as const).map(
    (id) => ({ id, ms: 0, summary: `${lines.length} lines` }),
  );

  return {
    header: {
      customerId,
      customerMatchedBy: customerId ? "Email domain" : null,
      contact: input.from?.name ?? null,
      po: null,
      job: null,
      needBy: null,
      rush: null,
      shipTo: null,
      delivery: "delivery",
      noSubs: false,
    },
    lines,
    ignored: [],
    stages,
    ms: 0,
  };
}
