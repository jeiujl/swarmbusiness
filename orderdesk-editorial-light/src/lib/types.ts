/**
 * The shared domain model. Every module in OrderDesk speaks these types.
 *
 * Reading order: catalog -> customers -> margin rules -> incoming documents
 * -> what the engine returns -> what a person decides -> the filed quote.
 */

/* ------------------------------------------------------------------ */
/* Catalog                                                             */
/* ------------------------------------------------------------------ */

export type Division = "electrical" | "hvac" | "industrial";

export type CategoryId =
  // electrical
  | "breakers"
  | "wire"
  | "conduit"
  | "boxes"
  | "devices"
  | "fuses"
  | "motor-control"
  | "lighting"
  | "disconnects"
  // hvac
  | "capacitors"
  | "hvac-motors"
  | "thermostats"
  | "refrigerant"
  | "copper"
  | "filters"
  | "hvac-parts"
  // industrial
  | "bearings"
  | "belts"
  | "valves"
  | "fasteners"
  | "mro";

export type BranchId = "RFD" | "MSN" | "DBQ";

/** Selling units, as an ERP would key them. */
export type Uom = "EA" | "FT" | "RL" | "BX" | "PK" | "CS" | "CYL" | "BG" | "PR" | "LB";

/**
 * Machine-readable attributes. The engine compares these against attributes it
 * reads out of the contractor's text, so values must use the canonical forms
 * below. Never include units or quote marks: "3/4", not `3/4"`.
 */
export interface Attrs {
  /** Ampere rating: 20 */
  amps?: number;
  /** Poles: 1, 2, 3 */
  poles?: number;
  /** Line voltage as printed, no unit: "120/240", "240", "277", "440", "600" */
  volts?: string;
  /** Coil or control voltage: "24", "120", "208/240" */
  coil?: string;
  /** Capacitance in microfarads: "45/5", "7.5" */
  mfd?: string;
  /** Horsepower as written on a nameplate: "1/2", "1/3", "5" */
  hp?: string;
  rpm?: number;
  phase?: 1 | 3;
  /** Conductor gauge: "14", "12", "10", "2", "2/0" */
  awg?: string;
  /** Cable make-up: "12/2", "14/3" */
  cable?: string;
  stranding?: "solid" | "stranded";
  /** Nominal trade size in inches: "1/2", "3/4", "1-1/4", "2" */
  size?: string;
  /** Three-part dimension: "20x25x1" */
  dims?: string;
  /** Length of one piece or roll, in feet */
  lengthFt?: number;
  /** "black" | "white" | "green" | "red" | "blue" | "gray" | "ivory" ... */
  color?: string;
  /** "EMT" | "PVC" | "RMC" | "brass" | "copper" | "stainless" | "zinc" ... */
  material?: string;
  merv?: number;
  /** "R-410A" | "R-454B" | "R-32" | "R-134a" ... */
  refrigerant?: string;
  weightLb?: number;
  /** Panel or product family that must not be crossed: "QO", "HOM", "BR", "Q-LINE", "J", "RK5" */
  family?: string;
  shape?: "round" | "oval";
  gang?: number;
  /** Bearing or belt designation: "6205", "A42", "B68", "3VX500" */
  code?: string;
}

export type SubstituteGrade =
  /** Same form, fit and function; interchange is routine. */
  | "direct"
  /** Does the same job; the contractor should confirm. */
  | "equivalent"
  /** Meets or exceeds the original. */
  | "upgrade";

export interface SubstituteLink {
  skuId: string;
  grade: SubstituteGrade;
  /** One plain sentence on why it is safe to swap, and what differs. */
  note: string;
}

export interface CrossReference {
  brand: string;
  mpn: string;
}

export interface Sku {
  /** House item number: a three-letter vendor code and the part number, "SQD-QO120". */
  id: string;
  /** Manufacturer part number exactly as printed: "QO120". */
  mpn: string;
  brand: string;
  /** ERP-style description, as a distributor would key it. ASCII only. */
  description: string;
  /** Canonical noun for the item, lower case: "breaker", "contactor", "ball valve". */
  kind: string;
  category: CategoryId;
  attrs: Attrs;
  uom: Uom;
  /**
   * What one selling unit holds, when a contractor might order by the contents.
   * A 500 ft reel sold as RL is { qty: 500, unit: "FT", label: "500 ft reel" }.
   */
  pack?: { qty: number; unit: "FT" | "EA"; label: string };
  /** Current landed cost per selling unit, USD. */
  cost: number;
  /** Published list price per selling unit, USD. */
  list: number;
  stock: Record<BranchId, number>;
  /** Vendor lead time in calendar days when the network is out. */
  leadDays: number;
  /** Trade slang and shorthand a counter person would recognise. */
  aliases: string[];
  /** Items we stock that can stand in for this one. */
  subs: SubstituteLink[];
  /** Other makers' part numbers this item replaces. */
  replaces: CrossReference[];
  /** Rules that follow the item out the door. */
  compliance?: "epa-608" | "hazmat-ground";
}

/* ------------------------------------------------------------------ */
/* Customers and margin rules                                          */
/* ------------------------------------------------------------------ */

export type Tier = "key" | "contract" | "standard" | "counter";

export interface Contact {
  name: string;
  email: string;
  phone: string;
}

/** Something about the account that has to be settled before goods leave. */
export interface AccountFlag {
  kind:
    /** Accounting stopped shipments until something is paid. Quoting is still fine. */
    | "credit-hold"
    /** The account pays only invoices that carry a PO number. */
    | "po-required"
    /** They will not take a partial delivery. */
    | "ship-complete";
  /** One plain sentence, as accounting would put it. */
  note: string;
}

export interface Customer {
  id: string;
  name: string;
  trade: string;
  tier: Tier;
  contacts: Contact[];
  /** Email domains that identify the account. */
  domains: string[];
  branch: BranchId;
  terms: string;
  taxExempt: boolean;
  /** Ship-to, one entry per printed line. */
  address: string[];
  /** The last price each item was invoiced at, keyed by SKU id. */
  lastPaid: Record<string, { price: number; daysAgo: number }>;
  flags?: AccountFlag[];
}

export interface MarginRule {
  category: CategoryId;
  /** Gross margin we aim for, by customer tier, as a fraction: 0.28 */
  target: Record<Tier, number>;
  /** Gross margin we do not go below unless a manager approves it. */
  floor: Record<Tier, number>;
}

/** Large lines earn a sharper target, never a lower floor. */
export interface QuantityBreak {
  /** Extended cost of the line at or above which the break applies, USD. */
  minExtendedCost: number;
  /** Points of margin given up against target, as a fraction: 0.02 */
  pointsOff: number;
}

export type MarginRules = Record<CategoryId, MarginRule>;

/**
 * Everything the desk knows before a request arrives. The demo ships one book;
 * an imported price file or a production database supplies another.
 */
export interface Book {
  /** Changes whenever the contents do, so caches know when to let go. */
  version: string;
  skus: Sku[];
  customers: Customer[];
  /** Who we are, so that our own replies in a thread are never read as an order. */
  ours?: Ours;
}

export interface Ours {
  /** "pecatonicasupply.example". One with an "@" in it is a whole address, for those who write from a free mailbox. */
  domains: string[];
  /** Names of the staff, because mail programs often show a name without its address. */
  people: string[];
}

/** Reps build orders. Managers also decide on prices below the floor. */
export type Role = "rep" | "manager";

export interface Person {
  id: string;
  name: string;
  role: Role;
  title: string;
  branch: BranchId;
}

/* ------------------------------------------------------------------ */
/* Incoming documents                                                  */
/* ------------------------------------------------------------------ */

/** text covers messages forwarded from a phone and anything pasted by hand. */
export type Channel = "email" | "pdf" | "text";

export interface ExpectedLine {
  /** Exact substring of the RFQ body this line was read from. */
  text: string;
  /** The right SKU id, or null when the honest answer is "not in our catalog". */
  skuId: string | null;
  /** Other SKU ids a competent counter person would also accept. */
  alsoAcceptable?: string[];
  /** Quantity in the SKU's selling units. */
  qty: number;
  /** Unit price the contractor asked for, if any. */
  requestedPrice?: number;
  /** We do not carry it, and the rep bought it in for a request that is already quoted. */
  sourced?: SourcedItem;
  /** What this line is meant to exercise. */
  traits?: (
    | "typo"
    | "ocr"
    | "partial"
    | "slang"
    | "uom"
    | "cross-reference"
    | "short-stock"
    | "below-floor"
    | "below-cost"
    | "ambiguous"
    | "not-carried"
  )[];
}

/**
 * Ground truth, written by hand next to the document. The engine never reads it.
 * An empty list of lines means the message is not a request for parts at all.
 */
export interface ExpectedOrder {
  po?: string;
  rush: boolean;
  /** Days from the day received to the day needed. */
  needByDays?: number;
  noSubs?: boolean;
  lines: ExpectedLine[];
}

export interface Rfq {
  /** "RFQ-2041" */
  id: string;
  channel: Channel;
  from: { name: string; email: string };
  /** Null when the sender is not an account we know. */
  customerId: string | null;
  /** Person id of the rep whose queue it lands in. */
  owner: string;
  subject: string;
  /** 0 is today. Dates are relative so the inbox always looks current. */
  daysAgo: number;
  /** 24-hour local time received: "07:42" */
  time: string;
  /** Exactly what the engine reads, mess and all. */
  body: string;
  /** Present on PDF requests. */
  attachment?: { filename: string; kind: "scan" | "digital"; cover: string };
  /** Present on the five samples offered on the workbench. */
  sample?: { order: 1 | 2 | 3 | 4 | 5; title: string; shows: string };
  /** Present on requests that were already quoted when the demo opens. */
  quoted?: {
    /** Minutes from arrival to approval. */
    afterMinutes: number;
    /** Seconds a person actually spent on it. */
    handlingSeconds: number;
    /** Person id of the approver. */
    by: string;
    outcome?: "won" | "lost";
    outcomeAfterDays?: number;
    /** Why it was lost, in the contractor's or the rep's words. */
    lostReason?: string;
  };
  /** Price exceptions already on file for this request when the demo opens. */
  asks?: {
    /** Must equal the text of one of the expected lines. */
    text: string;
    price: number;
    reason: string;
    /** Person id. */
    by: string;
    /** Absent while it is still waiting on a manager. */
    answer?: { approved: boolean; by: string; note?: string };
  }[];
  expected: ExpectedOrder;
}

/** A document open on the workbench, whatever its origin. */
export interface SourceDoc {
  id: string;
  origin: "rfq" | "paste" | "file";
  channel: Channel;
  title: string;
  from: { name: string; email?: string } | null;
  /** ISO timestamp. Relative dates in the text resolve against this. */
  receivedAt: string;
  /** Spans returned by the engine index into this exact string. */
  text: string;
  attachment?: { filename: string; kind: "scan" | "digital"; cover?: string };
}

/* ------------------------------------------------------------------ */
/* What the engine returns                                             */
/* ------------------------------------------------------------------ */

/** Half-open character range into SourceDoc.text. */
export interface Span {
  start: number;
  end: number;
}

export type SourcePartKind = "qty" | "item" | "price" | "note";

/** Where a line came from, down to the words that decided it. */
export interface LineSource extends Span {
  text: string;
  parts: (Span & { kind: SourcePartKind })[];
}

export type MatchMethod =
  /** Manufacturer part number, exact after case and punctuation. */
  | "part-number"
  /** Our own item number. */
  | "house-number"
  /** Exact once a typo or scan error is repaired: Q0120 -> QO120. */
  | "corrected"
  /** Unique prefix or fragment of a part number. */
  | "partial"
  /** Another maker's number that our item replaces. */
  | "cross-reference"
  /** Trade slang on file. */
  | "alias"
  /** Read from the description and attributes. */
  | "description";

export interface Candidate {
  skuId: string;
  /** 0 to 100. */
  confidence: number;
  method: MatchMethod;
  /** Short, plain reasons a person can check: "20 A matches", "Read Q0120 as QO120". */
  evidence: string[];
}

/** high: 90+. check: 70 to 89. low: under 70. none: nothing credible. */
export type ConfidenceBand = "high" | "check" | "low" | "none";

export type StockStatus =
  /** The shipping branch can fill it. */
  | "in-stock"
  /** Another branch can fill it by transfer. */
  | "transfer"
  /** The network has some, not all. */
  | "partial"
  /** The network has none. */
  | "backorder";

export interface StockCheck {
  status: StockStatus;
  branch: BranchId;
  /** On hand at the shipping branch. */
  onHand: number;
  /** On hand across all branches. */
  network: number;
  /** Units the network cannot cover today. */
  short: number;
  /** Days until the full quantity can leave the shipping branch. */
  etaDays: number;
  /** null when no need-by date was given. */
  meetsNeedBy: boolean | null;
  /** What lines before this one on the order take of the same item. It is off the counts above already. Absent when they take none. */
  taken?: { qty: number; lines: number[] };
}

export type PriceBasis =
  /** The contractor named a price in the request. */
  | "requested"
  /** The last price this account was invoiced. */
  | "last-paid"
  /** Our price for the account's tier. */
  | "tier";

export type MarginStatus = "healthy" | "near-floor" | "below-floor" | "below-cost";

export interface PriceCheck {
  basis: PriceBasis;
  /** Unit price that would go out if nobody stepped in. */
  offered: number;
  /** What this account pays when it names no price: the last one, or today's where that no longer clears the floor. */
  own: number;
  cost: number;
  tierPrice: number;
  /** Lowest unit price that still clears the floor. */
  floorPrice: number;
  targetPct: number;
  floorPct: number;
  /** Margin at the offered price. */
  marginPct: number;
  status: MarginStatus;
  /** Unit price we suggest instead. Equals offered when healthy. */
  recommended: number;
  /** (recommended - offered) x qty: margin lost if the offer stands. */
  exposure: number;
}

export interface SubstituteOffer {
  skuId: string;
  grade: SubstituteGrade;
  note: string;
  /** Why we are offering it now: "MARS-61005 is 8 short across all branches." */
  reason: string;
  /** The contractor wrote "no subs". Shown for information, never applied automatically. */
  blocked: boolean;
}

export type IssueCode =
  | "no-match"
  | "low-confidence"
  | "qty-unclear"
  | "short-stock"
  | "late"
  | "below-floor"
  | "below-cost"
  | "awaiting-approval"
  | "near-floor"
  /** The price they wrote is far above ours. */
  | "above-price"
  | "cross-referenced"
  | "unit-converted"
  | "duplicate"
  | "compliance"
  /** Somebody decided on these words, and they read as something else now. */
  | "look-again"
  /** It stands under another PO or another address than the order goes by. */
  | "other-order";

export interface Issue {
  code: IssueCode;
  /** stop: a person must decide. check: a person says yes to it, or changes it. info: for the record. */
  severity: "stop" | "check" | "info";
  message: string;
}

/** Their own words that take a line off the order again. It starts struck out, and a person agrees or puts it back. */
export interface LeftOff extends Span {
  /** Those words: "scratch the HOM250". */
  text: string;
  how:
    /** A sentence takes it back. */
    | "taken-back"
    /** A mark on the row says no: "(skip)", "- NO", an empty box among ticked ones. */
    | "marked"
    /** They cancel the whole order. */
    | "cancelled";
}

export interface OrderLine {
  /** "L1", "L2" ... in document order. */
  id: string;
  source: LineSource;
  /** Quantity in the matched item's selling units. */
  qty: number;
  /** What was literally written, before any unit conversion. */
  written: { qty: number | null; unit: string | null };
  /** "200 ft is 20 sticks of 10 ft", when the unit changed. */
  conversion: string | null;
  /**
   * Price the contractor named, converted to the matched item's selling unit.
   * "$0.19/ft" on a 500 ft reel arrives here as 95.
   */
  requestedPrice: number | null;
  match: Candidate | null;
  /** The other maker's number they asked for, when we matched by cross reference. */
  crossedFrom: CrossReference | null;
  /** Next best candidates, best first, never including the match. */
  alternatives: Candidate[];
  band: ConfidenceBand;
  /** This line, or the whole request, said no substitutions. */
  noSubs: boolean;
  /** Set when the network cannot fill the matched item on time and we stock a stand-in. */
  substitute: SubstituteOffer | null;
  /** Issues found while reading and matching. Stock and price issues are derived later. */
  issues: Issue[];
  /** Absent on a line they want. */
  leftOff?: LeftOff;
  /** Where else in the text they speak of it: a new count, a price, no substitutes. */
  said?: Span[];
  /** Their own heading over it: "Panel B", "Release 2, about 2 weeks out". See headings.ts. */
  under?: string;
}

/** A header field and the words it was read from. */
export interface Extracted<T> {
  value: T;
  span: Span | null;
}

export interface OrderHeader {
  customerId: string | null;
  /** "Email domain", "Signature", "Company name in the text", or null. */
  customerMatchedBy: string | null;
  contact: string | null;
  po: Extracted<string> | null;
  job: Extracted<string> | null;
  /** ISO date, yyyy-mm-dd. */
  needBy: Extracted<string> | null;
  /** The words that flagged it: "ASAP", "unit down". */
  rush: Extracted<string> | null;
  shipTo: Extracted<string> | null;
  delivery: "delivery" | "will-call";
  noSubs: boolean;
  /** Who a quote is for that goes to no account. Only a person sets it. */
  company?: string | null;
  /** What a person set, beside what the customer wrote: see order-details.ts. */
  byHand?: ("delivery" | "rush" | "needBy" | "shipTo" | "po" | "job" | "contact" | "company")[];
}

export type StageId = "read" | "match" | "stock" | "substitute" | "margin";

export interface StageReport {
  id: StageId;
  /** Measured compute time. */
  ms: number;
  /** One short sentence: "8 lines found in 41 lines of text". */
  summary: string;
}

export interface EngineInput {
  text: string;
  /** Email metadata when we have it. Pasted text may carry its own headers. */
  from?: { name?: string; email?: string } | null;
  subject?: string;
  /** ISO timestamp. */
  receivedAt: string;
  /** Force the account instead of detecting it. */
  customerId?: string | null;
  rules?: MarginRules;
}

/** What a sentence next to the order is about. */
export type RemarkTopic =
  | "tax"
  | "bill-to"
  | "payment"
  | "earlier-order"
  | "papers"
  | "delivery"
  | "price"
  /** When and how they want our answer. */
  | "reply"
  /** Something about the order that no line could take: "double the wire". */
  | "change"
  | "question"
  /** Goods they may want, and that no line speaks of. */
  | "goods";

/** What somebody has to read before the quote goes out, because no line and no field holds it. */
export interface Remark extends Span {
  topic: RemarkTopic;
  /** The account that "charge it to Dorsey" speaks of. */
  customerId?: string;
}

export interface EngineResult {
  header: OrderHeader;
  lines: OrderLine[];
  /** Text that was recognised and set aside: signatures, disclaimers, old threads. */
  ignored: (Span & { reason: string })[];
  /** What else the message says and a rep has to know, in the order it was written. */
  remarks: Remark[];
  stages: StageReport[];
  /** Total measured compute time. */
  ms: number;
}

/* ------------------------------------------------------------------ */
/* What a person decides                                               */
/* ------------------------------------------------------------------ */

/** The line as it stood when a manager answered. A yes covers this, and nothing worse for us. */
export interface ExceptionTerms {
  skuId: string;
  /** Absent on an answer from before units were kept. */
  uom?: Uom;
  qty: number;
  cost: number;
  floorPrice: number;
  /** Null for a sale to nobody on file. */
  customerId: string | null;
}

/** A price under the floor needs a manager. This is the ask, and later the answer. */
export interface PriceException {
  /** Unit price asked for. */
  price: number;
  reason: string;
  /** What the line was priced at before, when that needed nobody. */
  was?: number;
  /** Names, not ids: this is printed in the audit trail. */
  askedBy: string;
  askedAt: string;
  status: "waiting" | "approved" | "declined";
  decidedBy?: string;
  decidedAt?: string;
  /** What the manager allowed, when it differs from the price asked for. */
  granted?: number;
  note?: string;
  /** What the manager saw. Absent while it waits. */
  terms?: ExceptionTerms;
}

/** A part we do not carry, priced from a vendor's answer and sold as a special order. */
export interface SourcedItem {
  mpn: string;
  brand: string;
  description: string;
  /** Decides which margin rule applies. */
  category: CategoryId;
  uom: Uom;
  vendor: string;
  cost: number;
  leadDays: number;
}

/** What a decision was made about: the words of the customer, and what they were read as then. */
export interface DecidedAt extends Span {
  /** Null when no item was matched. */
  skuId: string | null;
  qty: number;
  /** The unit the line was sold in once that was decided, because a count or a price is for one unit. */
  uom?: Uom;
  /** The account it was read for. Another one can have bought something else under the same words. */
  customerId: string | null;
  /** Somebody has put these words right since, and they ask for something else now. */
  reworded?: boolean;
}

/** Only what a person changed. Anything absent means the engine's answer stands. */
export interface LineDecision {
  /** Kept with every decision, because a line can have another number the next time the text is read: see decisions.ts. */
  at?: DecidedAt;
  skuId?: string;
  /** The item that one was taken in the place of, because it was short or late. Absent on an answer to "which one?". */
  inPlaceOf?: string;
  /** Takes the place of a catalog item on a line we could not match. */
  sourced?: SourcedItem;
  /** Somebody said that we do not carry it, whatever it was read as. */
  notCarried?: boolean;
  qty?: number;
  price?: number;
  exception?: PriceException;
  /** Ship the original late instead of taking the substitute. */
  acceptShort?: boolean;
  approved?: boolean;
  /** true: left off the quote. false: a person put back what their own words had taken off. */
  removed?: boolean;
}

/** One line after the engine's answer and the person's decision are combined. */
export interface WorkingLine {
  id: string;
  source: LineSource;
  /** The catalog item, or a stand-in record built from a sourced part. */
  sku: Sku | null;
  /** The item is a special order bought in for this quote. */
  sourced: SourcedItem | null;
  qty: number;
  unitPrice: number;
  extended: number;
  marginPct: number;
  stock: StockCheck | null;
  price: PriceCheck | null;
  confidence: number;
  band: ConfidenceBand;
  /** The item was taken in the place of another one, and nobody doubted that they asked for that one. */
  substituted: (SubstituteLink & { inPlaceOf: string }) | null;
  /** What could take the place of the item it has now, when that is short or late. */
  offer: SubstituteOffer | null;
  /** Engine issues still open, plus stock and margin issues at the current item and price. */
  issues: Issue[];
  /** No "stop" issue is open. */
  ready: boolean;
  /** Signed off by a person, and nothing has come up since. */
  approved: boolean;
  removed: boolean;
  /** Their words that took it off, while nobody has agreed or put it back. Null on every other line. */
  leftOff: LeftOff | null;
  /** Margin kept by holding price instead of letting the offer stand. */
  recovered: number;
}

export interface OrderTotals {
  lines: number;
  subtotal: number;
  cost: number;
  marginPct: number;
  freight: number;
  freightLabel: string;
  tax: number;
  total: number;
  recovered: number;
}

export interface WorkingOrder {
  customer: Customer | null;
  tier: Tier;
  branch: BranchId;
  lines: WorkingLine[];
  totals: OrderTotals;
  /** The account's flags that apply to this order. They never block a quote. */
  notices: AccountFlag[];
}

/** What the primary button should do next. */
export type Readiness =
  /** Nothing open: approve. */
  | { kind: "ready" }
  /** The rest is settled, and these lines have no item: to source, or to ask about. The quote can go out and says so. */
  | { kind: "partial"; lineIds: string[]; toAsk: number }
  /**
   * Every open item has a recommended fix: accept them all and approve. While a
   * manager has lines, the approval waits for those. without are the lines that
   * have no item, which the quote goes out without.
   */
  | { kind: "fixes"; count: number; waiting: string[]; without: string[] }
  /** A person has to look at these lines first: which item or how many is not certain. */
  | { kind: "look"; lineIds: string[] }
  /** Nothing left for the rep: a manager has to answer these price exceptions. */
  | { kind: "waiting"; lineIds: string[] }
  /** Nothing to sell. */
  | { kind: "empty" };

/* ------------------------------------------------------------------ */
/* The filed quote                                                     */
/* ------------------------------------------------------------------ */

export interface QuoteLine {
  position: number;
  skuId: string;
  mpn: string;
  brand: string;
  description: string;
  asWritten: string;
  qty: number;
  uom: Uom;
  unitPrice: number;
  extended: number;
  /** Internal. Never printed on anything a customer sees. */
  cost: number;
  marginPct: number;
  /** Margin kept by holding price. */
  recovered: number;
  /** The price of theirs that this one is above. Also set where the margin allowed it and somebody priced higher. */
  recoveredFrom?: PriceBasis;
  /** Internal. A manager allowed this price below the floor. */
  exception?: { reason: string; approvedBy: string };
  /** Internal. Vendor a special order was bought from. */
  vendor?: string;
  /** Internal. The floor in force when it was filed, so later rule changes do not rewrite history. */
  floorPct?: number;
  /** Internal. Special orders and imported items have no catalog entry to look it up in later. */
  category?: CategoryId;
  /** Printed availability: "In stock, Rockford" or "Ships in 6 days". */
  availability: string;
  /**
   * Printed when the item quoted is not the one they named.
   * stand-in: we were short. cross-reference: they gave another maker's number.
   */
  substitution?: { kind: "stand-in" | "cross-reference"; note: string };
  compliance?: Sku["compliance"];
  /** The customer's own heading over it. See headings.ts. */
  under?: string;
}

export type QuoteEventKind =
  | "approved"
  | "revised"
  | "sent"
  | "won"
  | "lost"
  /** Written to the ERP import file. */
  | "released";

export interface QuoteEvent {
  kind: QuoteEventKind;
  at: string;
  by: string;
  note?: string;
  /** Set where it is about an earlier revision: the ERP took that one when it had been replaced already. */
  revision?: number;
}

export type QuoteStatus = "open" | "sent" | "won" | "lost" | "expired";

export interface Quote {
  /** "Q-10432" */
  id: string;
  /** Numbers it had before it was renumbered, oldest first. The customer may still have it under one of them. */
  formerIds?: string[];
  /** 1 when first filed. Revising a quote keeps its number and raises this. */
  revision: number;
  rfqId: string | null;
  sourceTitle: string;
  channel: Channel;
  /** When the request arrived. Turnaround is createdAt minus this. */
  receivedAt: string;
  createdAt: string;
  validUntil: string;
  customer: { id: string | null; name: string; address: string[]; terms: string; tier: Tier };
  contact: string | null;
  po: string | null;
  job: string | null;
  needBy: string | null;
  rush: boolean;
  delivery: "delivery" | "will-call";
  /** Where the request asked for it, when that is not the account's own address. */
  shipTo?: string;
  branch: BranchId;
  lines: QuoteLine[];
  /** Requested, not quoted: no match, or left off by the approver. */
  notQuoted: { text: string; reason: string }[];
  /** Internal. Printed on the ERP file so nothing ships by accident, never on the quote. */
  notices: AccountFlag[];
  totals: OrderTotals;
  approval: {
    by: string;
    /** Seconds a person spent on it, not counting time away from the desk. */
    seconds: number;
    /** Decisions the person made along the way. */
    touches: number;
  };
  /** Oldest first. The first is always "approved". */
  events: QuoteEvent[];
}

export interface Brand {
  name: string;
  tagline: string;
  address: string[];
  phone: string;
  email: string;
  /** Hex colour used for rules and the total on customer documents. */
  accent: string;
  /** PNG or JPEG data URL, optional. */
  logo: string | null;
}
