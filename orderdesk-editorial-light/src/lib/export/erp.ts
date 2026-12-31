import { toCsv, type Column } from "@/lib/csv";
import { ERP_FIELDS, type ErpFieldId, type ErpRow } from "@/lib/export/erp-fields";
import { quotesName, safeFileName } from "@/lib/export/filenames";
import { plainAscii } from "@/lib/export/text-fit";
import { unitPlain } from "@/lib/format";
import type { Quote } from "@/lib/types";

/**
 * Approved quotes as a file an ERP can import: one row per line, with the order
 * repeated on each. A layout says which columns, under which names. The five
 * here are starting points. People change them and save their own.
 */

export interface ErpColumn {
  header: string;
  /** What fills the column. "fixed" puts the same text in every row. */
  field: ErpFieldId | "fixed";
  fixed?: string;
}

export const ERP_DATE_FORMATS = ["MM/DD/YYYY", "M/D/YYYY", "MM/DD/YY", "YYYY-MM-DD", "YYYYMMDD"] as const;
export type ErpDateFormat = (typeof ERP_DATE_FORMATS)[number];

export const ERP_DELIMITERS = [
  { value: ",", label: "Comma" },
  { value: "\t", label: "Tab" },
  { value: "|", label: "Pipe" },
  { value: ";", label: "Semicolon" },
] as const;
export type ErpDelimiter = (typeof ERP_DELIMITERS)[number]["value"];

export interface ErpLayout {
  id: string;
  label: string;
  /** Where the column names come from, and what to settle before the first import. */
  about: string;
  columns: ErpColumn[];
  dates: ErpDateFormat;
  /** Decimal places on prices. One that was quoted finer than that keeps its own, up to four. */
  decimals: 2 | 3 | 4;
  delimiter: ErpDelimiter;
  /** Put column names in the first row. */
  header: boolean;
  /** Add the freight charge as a row of its own. */
  freightRow: boolean;
}

const col = (header: string, field: ErpFieldId): ErpColumn => ({ header, field });
const fixed = (header: string, value: string): ErpColumn => ({ header, field: "fixed", fixed: value });

/** Shown wherever a layout is chosen. */
export const ERP_CAVEAT =
  "A starting layout to confirm with your ERP administrator, not a certified connector.";

const GENERIC: ErpLayout = {
  id: "generic",
  label: "Generic CSV",
  about: "Every field a buyer or an importer is likely to need, under plain names. Opens in Excel.",
  dates: "YYYY-MM-DD",
  decimals: 2,
  delimiter: ",",
  header: true,
  freightRow: true,
  columns: [
    col("Quote", "quoteNumber"),
    col("Revision", "revision"),
    col("Date", "orderDate"),
    col("Customer PO", "customerPo"),
    col("Job", "job"),
    col("Account ID", "accountId"),
    col("Account", "accountName"),
    col("Contact", "contact"),
    col("Ship via", "shipVia"),
    col("Ship to", "shipTo"),
    col("Needed by", "neededBy"),
    col("Rush", "rush"),
    col("Branch", "branch"),
    col("Terms", "terms"),
    col("Approved by", "approvedBy"),
    col("Hold", "hold"),
    col("Hold reason", "holdReason"),
    col("Line", "lineNumber"),
    col("Item ID", "itemId"),
    col("Part number", "partNumber"),
    col("Maker", "maker"),
    col("Description", "description"),
    col("Quantity", "quantity"),
    col("Unit", "unit"),
    col("Unit price", "unitPrice"),
    col("Extended", "extended"),
    col("Note", "note"),
    col("Special order vendor", "vendor"),
    col("Special order cost", "specialCost"),
  ],
};

const PROPHET_21: ErpLayout = {
  id: "prophet-21",
  label: "Epicor Prophet 21",
  about:
    "Uses the order and line field names Prophet 21 integrators publish. Its scheduled import only reads files that match the template your site has set up, so line the columns up with yours first. The import's edit-only mode checks a file without creating orders.",
  dates: "MM/DD/YYYY",
  decimals: 4,
  delimiter: ",",
  header: true,
  freightRow: true,
  columns: [
    fixed("Company ID", "1"),
    col("Customer ID", "accountId"),
    col("Location ID", "branch"),
    col("PO No", "customerPo"),
    col("Order Date", "orderDate"),
    col("Requested Date", "neededBy"),
    col("Taker", "approvedBy"),
    col("Job Name", "job"),
    col("Contact", "contact"),
    col("Carrier ID", "shipVia"),
    col("Terms", "terms"),
    col("Web Reference No", "quoteNumber"),
    col("Quote Revision", "revision"),
    col("Hold", "hold"),
    col("Hold Reason", "holdReason"),
    col("Line No", "lineNumber"),
    col("Item ID", "itemId"),
    col("Extended Desc", "description"),
    col("Unit Quantity", "quantity"),
    col("Unit of Measure", "unit"),
    col("Unit Price", "unitPrice"),
    col("Source Location ID", "branch"),
    col("Required Date", "neededBy"),
    col("Line Note", "note"),
  ],
};

const ECLIPSE: ErpLayout = {
  id: "eclipse",
  label: "Epicor Eclipse",
  about:
    "Epicor does not publish an order import layout for Eclipse. These are the fields its order entry asks for, under the names reps know. Your administrator or Epicor partner maps them to the import or API you use.",
  dates: "MM/DD/YYYY",
  decimals: 3,
  delimiter: ",",
  header: true,
  freightRow: true,
  columns: [
    col("Customer ID", "accountId"),
    col("Customer Name", "accountName"),
    col("Customer PO", "customerPo"),
    col("Release", "job"),
    col("Ordered By", "contact"),
    col("Writer", "approvedBy"),
    col("Order Date", "orderDate"),
    col("Required Date", "neededBy"),
    col("Ship Via", "shipVia"),
    col("Price Branch", "branch"),
    col("Ship Branch", "branch"),
    col("Terms", "terms"),
    col("Reference", "quoteNumber"),
    col("Quote Revision", "revision"),
    col("Order Hold", "hold"),
    col("Hold Reason", "holdReason"),
    col("Line", "lineNumber"),
    col("Product ID", "itemId"),
    col("Catalog Number", "partNumber"),
    col("Product Description", "description"),
    col("Quantity", "quantity"),
    col("UOM", "unit"),
    col("Unit Price", "unitPrice"),
    col("Line Comment", "note"),
  ],
};

const SXE: ErpLayout = {
  id: "sxe",
  label: "Infor CloudSuite SX.e",
  about:
    "Headings match Infor's published Import From Excel format for sales orders. That import reads a workbook with one sheet per order and the order fields in a block at the top, so use this file with a mapped import, or paste its line columns into that workbook. SX.e has no freight heading there: add the charge as an addon.",
  dates: "MM/DD/YY",
  decimals: 2,
  delimiter: ",",
  header: true,
  freightRow: false,
  columns: [
    col("Customer #", "accountId"),
    col("Warehouse", "branch"),
    fixed("Order Type", "SO"),
    col("Customer PO", "customerPo"),
    col("Placed By", "contact"),
    col("Ship Via", "shipVia"),
    col("Terms", "terms"),
    col("Reference", "quoteNumber"),
    col("Quote Revision", "revision"),
    col("Requested Ship Date", "neededBy"),
    col("Instructions", "holdReason"),
    col("Hold", "hold"),
    col("Freight", "freight"),
    col("Product", "itemId"),
    col("Description", "description"),
    col("Quantity", "quantity"),
    col("Unit", "unit"),
    col("Price", "unitPrice"),
    col("Vendor", "vendor"),
    col("Product Cost", "specialCost"),
  ],
};

const NETSUITE: ErpLayout = {
  id: "netsuite",
  label: "NetSuite",
  about:
    "For the Import Assistant: Transactions, then Sales Order. The external ID repeats on every line, which is how NetSuite gathers lines into one order. Map customers and items by the IDs your account uses. Hold and Quote Revision need custom fields, and dates have to match the format in your NetSuite preferences.",
  dates: "M/D/YYYY",
  decimals: 2,
  delimiter: ",",
  header: true,
  freightRow: false,
  columns: [
    col("External ID", "quoteNumber"),
    col("Quote Revision", "revision"),
    col("Customer", "accountId"),
    col("Date", "orderDate"),
    col("PO #", "customerPo"),
    col("Memo", "job"),
    col("Terms", "terms"),
    col("Location", "branchName"),
    col("Ship Date", "neededBy"),
    col("Ship Via", "shipVia"),
    col("Shipping Cost", "freight"),
    col("Hold", "hold"),
    col("Hold Reason", "holdReason"),
    col("Item", "itemId"),
    col("Description", "description"),
    col("Quantity", "quantity"),
    col("Units", "unit"),
    col("Rate", "unitPrice"),
    col("Amount", "extended"),
  ],
};

export const ERP_LAYOUTS: ErpLayout[] = [GENERIC, PROPHET_21, ECLIPSE, SXE, NETSUITE];

export function erpDate(iso: string, format: ErpDateFormat): string {
  const date = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  const year = String(date.getFullYear());
  const month = String(date.getMonth() + 1);
  const day = String(date.getDate());
  return format
    .replace("YYYY", year)
    .replace("YY", year.slice(2))
    .replace("MM", month.padStart(2, "0"))
    .replace("DD", day.padStart(2, "0"))
    .replace(/M(?!M)/, month)
    .replace(/D(?!D)/, day);
}

/** One cell, written the way the layout asks. */
function cell({ field, fixed: text = "" }: ErpColumn, row: ErpRow, layout: ErpLayout): string | number {
  if (field === "fixed") return text;
  const { kind, read } = ERP_FIELDS[field];
  const value = read(row);
  if (value == null) return "";
  if (kind === "date") return erpDate(String(value), layout.dates);
  // A price is text here, so that 14.10 keeps its last zero.
  if (kind === "price") return unitPlain(Number(value), layout.decimals);
  if (kind === "money") return Number(value).toFixed(layout.decimals);
  return typeof value === "number" ? value : plainAscii(value);
}

/** The rows of the file: every line, then freight where the layout wants it and there is any. */
export const erpRows = (quotes: Quote[], { freightRow }: Pick<ErpLayout, "freightRow">): ErpRow[] =>
  quotes.flatMap((quote): ErpRow[] => [
    ...quote.lines.map((line) => ({ quote, line })),
    ...(freightRow && quote.totals.freight > 0 ? [{ quote, line: null }] : []),
  ]);

/** Cells as they will be written, for a preview. */
export const erpCells = (rows: ErpRow[], layout: ErpLayout): string[][] =>
  rows.map((row) => layout.columns.map((column) => String(cell(column, row, layout))));

export interface TextFile {
  filename: string;
  text: string;
  type: string;
}

export function erpFile(quotes: Quote[], layout: ErpLayout = GENERIC): TextFile {
  const columns: Column<ErpRow>[] = layout.columns.map((column) => ({
    header: column.header,
    value: (row) => cell(column, row, layout),
  }));
  const tabbed = layout.delimiter !== ",";
  return {
    filename: `${safeFileName(`${quotesName(quotes)} for ${layout.label}`)}.${tabbed ? "txt" : "csv"}`,
    text: toCsv(erpRows(quotes, layout), columns, { delimiter: layout.delimiter, header: layout.header }),
    type: tabbed ? "text/plain" : "text/csv",
  };
}
