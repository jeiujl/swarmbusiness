import { BRANCH_BY_ID, DEFAULT_BRAND, FREIGHT } from "@/data/company";
import { dayLabel, longDate, money, quantity, unitAmount } from "@/lib/format";
import { orderPo, poWords } from "@/lib/export/acceptance";
import { formInks, type FormInks } from "@/lib/export/color";
import { nameOnPaper, shipToLines } from "@/lib/export/ship-to";
import { printable } from "@/lib/export/text-fit";
import { headingsOver } from "@/lib/headings";
import type { WhyNotQuoted } from "@/lib/not-quoted";
import { COUNTER_SALE } from "@/lib/order-details";
import { settledAs } from "@/lib/quotes";
import type { Brand, Quote, QuoteLine } from "@/lib/types";

/**
 * The quote as the customer gets it, already worded.
 *
 * The PDF, the HTML file, the email and the sheet on screen are drawn from this
 * and nothing else, so what may leave the building is decided in this one file.
 * Cost, margin, vendors, price exceptions and account notices never come in.
 */
export interface QuoteSheet {
  seller: {
    name: string;
    /** Under the name: tagline and address. Under a logo: name and address. */
    under: string[];
    phone: string;
    email: string;
    logo: string | null;
    inks: FormInks;
  };
  /** "Quote Q-10432" */
  title: string;
  id: string;
  /** "Revision 2". Null the first time round. */
  revision: string | null;
  issued: string;
  validUntil: string;
  parties: { label: string; lines: string[] }[];
  /** The ruled strip above the lines: PO, job, terms and so on. */
  facts: { label: string; value: string }[];
  lines: SheetLine[];
  /** isTheirs: they took it off themselves, so they know. isFile: the name of a file that nobody could read. */
  notQuoted: { text: string; reason: string; isTheirs: boolean; isFile: boolean }[];
  totals: { label: string; value: string }[];
  total: string;
  /** How to say yes, or that they have. */
  toOrder: string;
  /** They said yes to it, so it is an order. */
  isOrdered: boolean;
  /** Who to call with a question. The letterhead may have another number. */
  phone: string;
  notes: string[];
  po: string | null;
}

export interface SheetLine {
  /** The customer's own heading that starts above this line, as "Panel B". */
  heading: string | null;
  /** The heading it stands under, on this page or the one before. */
  under: string | null;
  position: string;
  mpn: string;
  brand: string;
  description: string;
  availability: string;
  qty: string;
  uom: string;
  price: string;
  /** Digits this price is short of the longest fraction on the quote, so the points can stand under each other. */
  priceTail: number;
  extended: string;
  /** Says so when the item is not the one they named, and why it will do. */
  note: string | null;
}

/** "Quote Q-10432, revision 2, page 1 of 3" */
export const pageLabel = (sheet: QuoteSheet, number: number, of: number): string =>
  [sheet.title, sheet.revision?.toLowerCase(), `page ${number} of ${of}`].filter(Boolean).join(", ");

const twoDecimals = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
/** 1,284.50. Line amounts go without the dollar sign, as on any order form. */
export const amount = (value: number): string => twoDecimals.format(value);

/** "4", "4 and 5", "4, 5 and 7" */
export const listed = (items: (string | number)[]): string =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

/** Keeps a pasted paragraph from taking over the page. It ends between two words, unless one word is all there is. */
function clipped(text: string, most: number): string {
  const tidy = printable(text);
  if (tidy.length <= most) return tidy;
  const start = tidy.slice(0, most);
  return `${start.slice(0, start.lastIndexOf(" ")).replace(/[\s.,;:]+$/, "") || start.slice(0, -1)}\u2026`;
}

/** Only a picture we stored ourselves goes into a document, never an address to fetch. */
const LOGO = /^data:image\/(?:png|jpeg);base64,[a-z0-9+/=]+$/i;

/** Names the rate, and what it is on, only while that still explains the amount. An old quote may predate a change. */
function taxRow({ branch, totals: { subtotal, freight, tax } }: Quote) {
  const { salesTax, taxesDelivery } = BRANCH_BY_ID[branch];
  const onDelivery = taxesDelivery && freight > 0;
  const due = (subtotal + (onDelivery ? freight : 0)) * salesTax;
  // No tax where some was due: the account is exempt. On an order of cents it only rounds to nothing.
  if (tax === 0) return { label: "Sales tax", value: due >= 0.005 ? "Exempt" : money(0) };
  const explains = (amount: number) => Math.abs(amount - tax) < 0.011;
  const rate = `Sales tax, ${Number((salesTax * 100).toFixed(3))}%`;
  if (explains(due)) return { label: onDelivery ? `${rate} on parts and delivery` : rate, value: money(tax) };
  return { label: explains(subtotal * salesTax) ? rate : "Sales tax", value: money(tax) };
}

function freightRow({ freight, freightLabel }: Quote["totals"]) {
  const [how] = freightLabel.toLowerCase().split(",");
  return {
    label: how ? `Freight, ${how}` : "Freight",
    value: freight > 0 ? money(freight) : "No charge",
  };
}

/** "Line 4 ships", "Lines 4 and 5 ship" */
const linesThat = (lines: QuoteLine[], one: string, many: string) =>
  `${lines.length === 1 ? "Line" : "Lines"} ${listed(lines.map((l) => l.position))} ${lines.length === 1 ? one : many}`;

function shippingNotes(lines: QuoteLine[]): string[] {
  const refrigerant = lines.filter((l) => l.compliance === "epa-608");
  // Cylinders of refrigerant are hazardous goods too.
  const ground = lines.filter((l) => l.compliance);
  const notes: string[] = [];
  if (refrigerant.length > 0) {
    notes.push(
      `${linesThat(refrigerant, "is", "are")} refrigerant, sold only to buyers with EPA Section 608 certification. We need a copy on file before it ships.`,
    );
  }
  if (ground.length > 0) {
    notes.push(`${linesThat(ground, "ships", "ship")} by ground only, under hazardous goods rules.`);
  }
  return notes;
}

/** What the approver filed, in words meant for the person who asked. */
const NOT_QUOTED: Record<WhyNotQuoted, string> = {
  "Not in our catalog, sourcing": "We do not stock this. Ask us to find a source and a price.",
  "Not clear which item": "We could not tell which item this is. Send us the part number or a photo and we will price it.",
  "Could not be read": "We could not read this. Send us what it says in the text of an email and we will price it.",
  "You took this off": "Left off, as you asked. Call us if you need it after all.",
  "Left off at approval": "Not included. Call us if you still need it.",
};
const THEIRS: WhyNotQuoted = "You took this off";
const A_FILE: WhyNotQuoted = "Could not be read";
const isReason = (reason: string): reason is WhyNotQuoted => Object.hasOwn(NOT_QUOTED, reason);

/**
 * The number to call about this quote. A branch has its own, until someone puts
 * another company's number on the paper.
 */
const deskPhone = (quote: Quote, brand: Brand): string =>
  brand.phone === DEFAULT_BRAND.phone ? BRANCH_BY_ID[quote.branch].phone : brand.phone;

function parties(quote: Quote, brand: Brand): QuoteSheet["parties"] {
  const name = nameOnPaper(quote);
  const street = quote.customer.address.filter((line) => line !== name);
  const shipTo = shipToLines(quote);
  const attention = quote.contact && quote.contact !== name ? [`Attention ${quote.contact}`] : [];
  const branch = BRANCH_BY_ID[quote.branch];
  const headOffice = brand.address.some((line) => line.includes(branch.city));

  const destination =
    quote.delivery === "will-call"
      ? {
          label: "Pick up at",
          lines: [
            `${branch.city} branch`,
            ...(headOffice ? brand.address : [`${branch.city}, ${branch.state}`]),
          ],
        }
      : { label: "Ship to", lines: [...(name === COUNTER_SALE ? [] : [name]), ...(shipTo.length > 0 ? shipTo : ["Address not given yet"])] };

  return [
    {
      label: "Quote for",
      lines: [name, ...street, ...attention],
    },
    destination,
    {
      label: "Your contact",
      lines: [quote.approval.by, `${branch.city} branch`, deskPhone(quote, brand), brand.email],
    },
  ].map(({ label, lines }) => ({ label, lines: lines.map(printable).filter(Boolean) }));
}

/** How to order. Whoever has done so is told that we have it. */
function howToOrder(isOrdered: boolean, po: string | null, phone: string, firstName: string): string {
  const call = `call ${phone}${firstName ? ` and ask for ${firstName}` : ""}`;
  if (!isOrdered) return `To order, reply with ${po ? "a go-ahead" : "your PO number"}, ${call}, or sign below and send this page back.`;
  return po ? `We have your order, ${poWords(po)}. With a question, ${call}.` : `We have your order. Send us your PO number, or ${call}.`;
}

/** Each line with the heading over it, and the one it stands under. */
function underHeadings(lines: QuoteLine[]): Pick<SheetLine, "heading" | "under">[] {
  let under: string | null = null;
  return headingsOver(lines).map((over) => {
    const heading = over === null ? null : clipped(over, 120);
    under = heading ?? under;
    return { heading, under };
  });
}

export function quoteSheet(quote: Quote, brand: Brand): QuoteSheet {
  const { totals } = quote;
  const headings = underHeadings(quote.lines);
  const fraction = ({ unitPrice }: QuoteLine) => unitAmount(unitPrice).split(".")[1].length;
  const longest = Math.max(2, ...quote.lines.map(fraction));
  const [firstName] = quote.approval.by.split(" ");
  const validUntil = longDate(quote.validUntil);
  const issued = longDate(quote.createdAt);
  const po = printable(orderPo(quote) ?? "") || null;
  const isOrdered = settledAs(quote) === "won";
  const phone = printable(deskPhone(quote, brand));
  const logo = brand.logo && LOGO.test(brand.logo) ? brand.logo : null;
  const name = printable(brand.name);
  const address = brand.address.map(printable).filter(Boolean).join(", ");

  const facts = [
    { label: "Your PO", value: po ?? "Not given yet" },
    { label: "Job", value: quote.job ? printable(quote.job) : "" },
    { label: "Needed by", value: quote.needBy ? dayLabel(quote.needBy, new Date(quote.createdAt)) : "" },
    { label: "Terms", value: printable(quote.customer.terms) },
    { label: "Ship via", value: totals.freightLabel.split(",")[0] || "Our truck" },
  ];

  return {
    seller: {
      name,
      under: (logo ? [[name, address].filter(Boolean).join(", ")] : [printable(brand.tagline), address]).filter(Boolean),
      phone: printable(brand.phone),
      email: printable(brand.email),
      logo,
      inks: formInks(brand.accent),
    },
    title: `Quote ${quote.id}`,
    id: quote.id,
    revision: quote.revision > 1 ? `Revision ${quote.revision}` : null,
    issued,
    validUntil,
    parties: parties(quote, brand),
    facts: facts.filter((fact) => fact.value),
    lines: quote.lines.map((line, i) => ({
      ...headings[i],
      position: String(line.position),
      mpn: printable(line.mpn),
      brand: printable(line.brand),
      description: clipped(line.description, 300),
      availability: printable(line.availability),
      qty: quantity(line.qty),
      uom: line.uom,
      price: unitAmount(line.unitPrice),
      priceTail: longest - fraction(line),
      extended: amount(line.extended),
      note: line.substitution ? clipped(line.substitution.note, 400) : null,
    })),
    notQuoted: quote.notQuoted.map(({ text, reason }) => ({
      text: clipped(text, 240),
      reason: NOT_QUOTED[isReason(reason) ? reason : "Left off at approval"],
      isTheirs: reason === THEIRS,
      isFile: reason === A_FILE,
    })),
    totals: [
      { label: "Subtotal", value: money(totals.subtotal) },
      freightRow(totals),
      taxRow(quote),
    ],
    total: money(totals.total),
    toOrder: howToOrder(isOrdered, po, phone, firstName),
    isOrdered,
    phone,
    notes: [
      ...(isOrdered
        ? [`Stock is as of ${issued}.`]
        : [
            `Prices are good through ${validUntil} for the quantities shown.`,
            `Stock is as of ${issued}. We set it aside once you order.`,
            ...(totals.freight === FREIGHT.truck ? [`Our truck is free on orders of ${money(FREIGHT.freeOver)} or more before tax.`] : []),
          ]),
      ...shippingNotes(quote.lines),
    ],
    po,
  };
}
