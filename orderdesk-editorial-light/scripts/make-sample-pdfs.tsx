import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { Document, Font, renderToBuffer } from "@react-pdf/renderer";
import type { ReactElement } from "react";
import { extractText } from "unpdf";
import { RFQS } from "@/data/rfqs";
import type { Rfq } from "@/lib/types";
import { words } from "./sample-pdfs/body";
import { HospitalOrder, SchoolOrder, SchoolRequest, VillageRequest } from "./sample-pdfs/public-forms";
import { SCANS } from "./sample-pdfs/scans";
import {
  EstimatorList,
  PanelMaterial,
  PlantRequisition,
  RivalQuote,
  SubmittalCover,
  VanRestock,
} from "./sample-pdfs/trade-forms";

/**
 * Writes the PDF behind every request that came as one to public/rfqs.
 *
 *   npm run samples
 *
 * Each sender has their own form. The words come from the request itself, and
 * every finished file is read back to make sure it still says them in order.
 */
const FOLDER = path.join(process.cwd(), "public/rfqs");
const LIMIT = 60_000;
/** Fixed, so that a second run writes the same files. */
const MADE = new Date("2026-12-01T12:00:00Z");

const FORMS: Record<string, (body: string) => ReactElement> = {
  ...SCANS,
  "MCCS_RFQ_27-014.pdf": (body) => <SchoolRequest body={body} />,
  "MCCS_PO_27-0386.pdf": (body) => <SchoolOrder body={body} />,
  "PineHollow_PW_lighting.pdf": (body) => <VillageRequest body={body} />,
  "PO_4500118362.pdf": (body) => <HospitalOrder body={body} />,
  "Quote_55172_Pellwood.pdf": (body) => <RivalQuote body={body} />,
  "PR-20966_Larkmoor.pdf": (body) => <PlantRequisition body={body} />,
  "2210-A_Larkpoint_material.pdf": (body) => <EstimatorList body={body} />,
  "BOM_1162_revC.pdf": (body) => <PanelMaterial body={body} />,
  "Submittal_014_r1.pdf": (body) => <SubmittalCover body={body} />,
  "Van3_restock.pdf": (body) => <VanRestock body={body} />,
};

async function build(rfq: Rfq, filename: string): Promise<Buffer> {
  const page = FORMS[filename];
  if (!page) throw new Error(`No form for ${filename}`);
  return renderToBuffer(
    <Document
      title={rfq.subject}
      author={rfq.from.name}
      subject="Sample document. The sender is not a real company."
      creationDate={MADE}
      modificationDate={MADE}
    >
      {page(rfq.body)}
    </Document>,
  );
}

async function check(rfq: Rfq, file: Buffer) {
  const { text } = await extractText(new Uint8Array(file), { mergePages: true });
  if (words(text) !== words(rfq.body)) {
    throw new Error(`${rfq.id} does not read back as written:\n${words(text)}\n\n${words(rfq.body)}`);
  }
  if (file.length > LIMIT) throw new Error(`${rfq.id} is ${file.length} bytes, over the limit of ${LIMIT}`);
}

async function main() {
  // A part number must never be broken with a hyphen that is not in it.
  Font.registerHyphenationCallback((word) => [word]);
  await mkdir(FOLDER, { recursive: true });
  for (const rfq of RFQS) {
    if (!rfq.attachment) continue;
    const { filename } = rfq.attachment;
    const file = await build(rfq, filename);
    await check(rfq, file);
    await writeFile(path.join(FOLDER, filename), file);
    process.stdout.write(`${filename}  ${(file.length / 1000).toFixed(1)} kB\n`);
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
