import { candidatesOn, LEFT_OFF, pricedAt } from "@/components/order/actions";
import { differences } from "@/components/order/attributes";
import {
  asWritten,
  atLines,
  linesOf,
  questionsOn,
  takenBackOn,
  whatIf,
  type LineView,
  type Matter,
  type OpenQuestion,
  type Question,
  type TakenBack,
} from "@/components/order/line-view";
import { writerOf } from "@/components/order/reply";
import { PEOPLE } from "@/data/company";
import { calledOffIn } from "@/lib/called-off";
import { lastingKey, type Answer, type Before } from "@/lib/decisions";
import { allOf, percent, plural, quantity, shortDate, unitMoney, weekdayDate } from "@/lib/format";
import { attentionOn, hasParts, type Attention } from "@/lib/inbox";
import { GRADE_LABEL } from "@/lib/labels";
import { aboutOneOf, answerHeading, answerLabel, quoteNamed, type AnswerStep, type FirstAnswer, type NamedAnswer } from "@/lib/named-quote";
import { asksForNothing, leftOver, leftWords, numberLabel } from "@/lib/no-parts";
import { fitsSeveral, isUnclear, noMatchOf, saidBeside } from "@/lib/no-match";
import { contextsOf, insteadOf, outgrown, quotable, withoutItem, workingLine } from "@/lib/order";
import { pastOrders, type PastOrder, type Repeated } from "@/lib/repeat";
import { needsStandIn } from "@/lib/stock";
import type { OpenOrder } from "@/lib/store";
import type { LineDecision, Person, Quote, Sku, WorkingLine } from "@/lib/types";

/**
 * Everything a set of orders needs from a person, gathered and put in the order
 * it makes sense to settle: which item, then whether we have it, then the price.
 * Pure: session.ts records the answers.
 */

export type RunKind =
  /** Their own words took it off again: "scratch the HOM250". */
  | "taken-back"
  | "match"
  /** They point at something without naming it: "2 of these". */
  | "unsaid"
  /** They mean something they bought before: "same as last time". */
  | "earlier"
  /** They sent a file that nobody could read. */
  | "unread"
  | "quantity"
  /** They wrote a price far above ours. */
  | "above"
  | "stock"
  | "price"
  /** A rep asked for a price under the floor, and the person here can allow it. */
  | "allow"
  | "no-match"
  /** Nothing in the message to sell. */
  | "empty";

export type RunGroup = "answers" | "items" | "stock" | "price" | "sourcing" | "no-parts";

const KINDS: RunKind[] = ["taken-back", "match", "unsaid", "earlier", "unread", "quantity", "above", "stock", "price", "allow", "no-match", "empty"];

const GROUP_OF: Record<RunKind, RunGroup> = {
  "taken-back": "items",
  match: "items",
  unsaid: "items",
  earlier: "items",
  unread: "items",
  quantity: "items",
  above: "items",
  stock: "stock",
  price: "price",
  allow: "price",
  "no-match": "sourcing",
  empty: "no-parts",
};

export const GROUPS: RunGroup[] = ["answers", "items", "stock", "price", "sourcing", "no-parts"];

export const GROUP_LABEL: Record<RunGroup, string> = {
  answers: "Answers to a quote",
  items: "What they want",
  stock: "Short or late",
  price: "Under the floor",
  sourcing: "Not in our catalog",
  "no-parts": "No parts in the message",
};

export interface RunQuestion {
  /** Stays the same while the same thing is being asked. */
  id: string;
  kind: RunKind;
  group: RunGroup;
  docId: string;
  open: OpenOrder;
  /** The line as it stood when the question came up. Null when the message has no lines. */
  view: LineView | null;
  issue: Matter | null;
  /** Everything the same words of theirs took off. The question is about all of it. */
  taken: TakenBack | null;
  /** What was answered, or null while it is open. */
  answer: RunAnswer | null;
}

/** One answer given in the run, with what it takes to go back on it. */
export interface RunAnswer {
  questionId: string;
  kind: RunKind;
  docId: string;
  /** The line it was about, by the key that lasts when a new price file counts the lines differently. Null for the whole message. */
  line: string | null;
  choiceId: string;
  /** The answer in a few words: "Held at $12.35". */
  said: string;
  /** Every decision there was on the lines it changed, by those keys. */
  before: Before;
  /** It took the whole message out of the queue. */
  aside?: boolean;
  /** Lines the answer put on the order. */
  added?: string[];
  /** Answers given in one go are taken back in one go. */
  batch: number;
}

/* ------------------------------------------------------------------ */
/* Finding the questions                                               */
/* ------------------------------------------------------------------ */

const KIND_OF: Record<Exclude<Question, "check">, RunKind> = {
  "taken-back": "taken-back",
  match: "match",
  "no-match": "no-match",
  quantity: "quantity",
  stock: "stock",
  price: "price",
  waiting: "allow",
};

/** A line without an item is one of five things, and each is asked about in its own way. */
function kindOf({ read, line }: LineView, { kind: question, issue }: OpenQuestion): RunKind {
  const isAgain = issue.code === "look-again";
  if (issue.code === "above-price") return "above";
  // Not certain: of the item, or of how many.
  if (question === "check" && (line.sku || !isAgain)) return isAgain || issue.code === "low-confidence" ? "match" : "quantity";
  if (question !== "no-match" && question !== "check") return KIND_OF[question];
  const why = noMatchOf(read);
  if (fitsSeveral(read)) return "match";
  return why === "unsaid" || why === "earlier" || why === "unread" ? why : "no-match";
}

const isManager = (me: Pick<Person, "role">) => me.role === "manager";

/** The item is part of it: a stand-in that is short as well is a new question. */
const idFor = (docId: string, view: LineView | null, kind: RunKind) =>
  [docId, view ? lastingKey(view.read) : "all", kind, view?.line.sku?.id ?? ""].join(":");

function ask(open: OpenOrder, view: LineView | null, kind: RunKind, issue: Matter | null, taken: TakenBack | null = null): RunQuestion {
  const docId = open.doc.id;
  return { id: idFor(docId, view, kind), kind, group: GROUP_OF[kind], docId, open, view, issue, taken, answer: null };
}

/** A message without parts that is about a quote of ours stands under a heading of its own. */
const groupWithout = (open: OpenOrder, quotes: Quote[]): RunGroup => (aboutOneOf(open, quotes) || numberLabel(open) ? "answers" : GROUP_OF.empty);

/** What is open on one order: at most one question a line, because the next depends on the answer. */
export function openQuestions(open: OpenOrder, me: Pick<Person, "role">, quotes: Quote[] = []): RunQuestion[] {
  if (open.work.approved || open.work.setAside) return [];
  if (open.result.lines.length === 0) return [{ ...ask(open, null, "empty", null), group: groupWithout(open, quotes) }];
  return linesOf(open).flatMap((view) => {
    const next = questionsOn(view).find(({ kind }) => kind !== "waiting" || isManager(me));
    const taken = takenBackOn(view.line, open.order.lines);
    // The first of the lines that the same words took off asks for all of them.
    if (!next || (taken && taken.lineIds[0] !== view.line.id)) return [];
    return [ask(open, view, kindOf(view, next), next.issue, taken)];
  });
}

/** The line as it stood before an answer. Null when its words are no line any more, or mean something else. */
export function viewBefore(open: OpenOrder, key: string, before: LineDecision = {}): LineView | null {
  const at = open.result.lines.findIndex((line) => lastingKey(line) === key);
  if (at < 0) return null;
  const read = open.result.lines[at];
  const ctx = contextsOf(open.result, open.work.decisions, open.ctx)(at + 1);
  return { n: at + 1, docId: open.doc.id, read, line: workingLine(read, before, ctx), decision: before, ctx };
}

function answered(open: OpenOrder, answer: RunAnswer, quotes: Quote[]): RunQuestion[] {
  const { kind, docId, line, questionId } = answer;
  const base = { id: questionId, kind, group: kind === "empty" ? groupWithout(open, quotes) : GROUP_OF[kind], docId, open, answer };
  if (line === null) return [{ ...base, view: null, issue: null, taken: null }];
  const view = viewBefore(open, line, answer.before[line]);
  if (!view) return [];
  const issue = questionsOn(view).find((question) => kindOf(view, question) === kind)?.issue ?? null;
  return [{ ...base, view, issue, taken: view.line.leftOff && takenBackOn(view.line, linesBefore(open, answer)) }];
}

/** The lines of the order as they stood before an answer that was about several. */
function linesBefore(open: OpenOrder, { before }: RunAnswer): WorkingLine[] {
  const at = contextsOf(open.result, open.work.decisions, open.ctx);
  return open.order.lines.map((line, i) => {
    const read = open.result.lines[i];
    const key = lastingKey(read);
    return key in before ? workingLine(read, before[key], at(i + 1)) : line;
  });
}

/** Every question of the run, answered ones included, in the order they are gone through. */
export function questionList(
  orders: OpenOrder[],
  answers: RunAnswer[],
  me: Pick<Person, "role">,
  quotes: Quote[] = [],
): RunQuestion[] {
  const place = new Map(orders.map((open, i) => [open.doc.id, i]));
  const byDoc = new Map(orders.map((open) => [open.doc.id, open]));
  const done = answers.flatMap((answer) => {
    const open = byDoc.get(answer.docId);
    return open ? answered(open, answer, quotes) : [];
  });
  const known = new Set(done.map(({ id }) => id));
  const still = orders.flatMap((open) => openQuestions(open, me, quotes)).filter(({ id }) => !known.has(id));
  return [...done, ...still].sort(
    (a, b) =>
      GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) ||
      place.get(a.docId)! - place.get(b.docId)! ||
      (a.view?.n ?? 0) - (b.view?.n ?? 0) ||
      KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) ||
      // The same thing asked twice about one line: the answered one came first.
      Number(a.answer === null) - Number(b.answer === null),
  );
}

export const unanswered = (list: RunQuestion[]): RunQuestion[] => list.filter(({ answer }) => answer === null);

/** The next open question after this one, starting over from the top when there is none below. */
export function nextOpen(list: RunQuestion[], after: string | null): RunQuestion | null {
  const at = list.findIndex(({ id }) => id === after);
  return unanswered([...list.slice(at + 1), ...list.slice(0, at + 1)])[0] ?? null;
}

/* ------------------------------------------------------------------ */
/* Saying what it is about                                             */
/* ------------------------------------------------------------------ */

const MANAGER = PEOPLE.find((person) => person.role === "manager")!;

export interface Wording {
  title: string;
  /** What they wrote about it, where that is no line of the order. */
  words?: string;
  /** What we know about it. */
  detail: string | null;
}

/** Lines of text with something on them, for saying how much was read. */
const linesOfText = (text: string) => text.split("\n").filter((line) => line.trim() !== "").length;

function priceWording({ line, decision, ctx }: LineView): Wording {
  const { price, unitPrice, sku } = line;
  const { exception } = decision;
  const { cost, floorPrice, floorPct, basis } = price!;
  const limit = `Our floor is ${unitMoney(floorPrice)}, ${percent(floorPct)} margin.`;
  const detail = unitPrice < cost ? `It costs us ${unitMoney(cost)}. ${limit}` : limit;
  if (exception?.status === "declined") {
    return {
      title: `${exception.decidedBy} declined ${unitMoney(exception.price)}`,
      detail: exception.note ? `“${exception.note}” ${limit}` : limit,
    };
  }
  const lapsed = outgrown(line, exception, ctx);
  if (lapsed) return { title: lapsed, detail: lapsed.includes("It now costs") ? limit : detail };
  if (decision.price != null) return { title: `It was priced at ${unitMoney(unitPrice)}`, detail };
  if (basis === "requested") return { title: `They want ${sku!.mpn} at ${unitMoney(unitPrice)}`, detail };
  const paid = ctx.customer?.lastPaid[sku!.id];
  const ago = paid ? `, ${plural(paid.daysAgo, "day")} ago` : "";
  return { title: `${sku!.mpn} would go out at ${unitMoney(unitPrice)}`, detail: `That is what they last paid${ago}. ${detail}` };
}

/** "6 QO120, 2 QO230 and 3 more": the lines those words are about, the way they were ordered. */
function severalOf({ result }: OpenOrder, { at }: TakenBack, most = 5): string {
  const named = at.slice(0, at.length > most + 1 ? most : at.length).map((n) => asWritten(result.lines[n - 1]));
  const more = at.length - named.length;
  return more > 0 ? `${named.join(", ")} and ${more} more` : `${named.slice(0, -1).join(", ")} and ${named.at(-1)}`;
}

/** They cancel an order from before, and that is all they write. */
const CALLS_OFF = "They call an order off";

/** The question in words: what is the matter, and what there is to know about it. quotes are all that were filed. */
export function wordingOf({ kind, view, issue, open, taken }: RunQuestion, quotes: Quote[] = []): Wording {
  const line = view?.line;
  switch (kind) {
    case "taken-back":
      return { title: taken!.title, ...(taken!.at.length > 1 ? { detail: severalOf(open, taken!) } : { words: taken!.words ?? undefined, detail: null }) };
    case "match":
      return {
        title: candidatesOn(view!).length > 1 && issue?.severity !== "check" ? "Which of these is it?" : "Is it this one?",
        detail: issue?.message ?? null,
      };
    case "unsaid":
      return { title: "Which item is it?", detail: "They point at something without naming it. Only they can say." };
    case "earlier":
      return {
        title: "Which order do they mean?",
        detail:
          pastOrders(quotes, open).length > 0
            ? "Pick one, then set how many of each."
            : open.ctx.customer
              ? `There is no earlier quote for ${open.ctx.customer.name} here.`
              : "We do not know the account, so there is nothing to look back at.",
      };
    case "unread":
      return { title: "What does it say?", detail: issue?.message ?? null };
    case "quantity":
      return { title: "How many do they want?", detail: issue?.message ?? null };
    case "above":
      return { title: "Which price is it?", detail: issue?.message ?? null };
    case "stock": {
      const { short, network, etaDays, taken } = line!.stock!;
      const { mpn } = line!.sku!;
      const wait = plural(etaDays, "day");
      if (short === 0) {
        return { title: `${mpn} would come too late`, detail: `It is ready in ${wait}, after the date they need it.` };
      }
      const first = taken && atLines(taken.lines);
      if (network === 0) {
        return first
          ? { title: `${mpn} is ${quantity(short)} short`, detail: `What we have goes to ${first}. The vendor takes ${wait}.` }
          : { title: `${mpn} is out`, detail: `No branch has any. The vendor takes ${wait}.` };
      }
      return {
        title: `${mpn} is ${quantity(short)} short`,
        detail: `${first ? `After ${first} we have` : "All branches together have"} ${quantity(network)} of the ${quantity(line!.qty)}. The vendor takes ${wait} for the rest.`,
      };
    }
    case "price":
      return priceWording(view!);
    case "allow": {
      const { askedBy, reason } = view!.decision.exception!;
      return {
        title: `${askedBy} asks to sell ${line!.sku!.mpn} at ${unitMoney(line!.unitPrice)}`,
        detail: `“${reason}” Our floor is ${unitMoney(line!.price!.floorPrice)}, ${percent(line!.price!.floorPct)} margin.`,
      };
    }
    case "no-match":
      return { title: "We do not carry this", detail: issue && saidBeside(issue.message, itemChoices(view!, CLOSEST).length) };
    case "empty": {
      const gist = gistOf(open, quotes);
      if (gist) return { title: gist.title, words: gist.words || undefined, detail: gist.note ?? null };
      // It may well be full of parts and prices: a vendor who offers his own.
      const read = linesOfText(open.doc.text);
      return {
        title: "Nothing here to quote",
        detail: `We read ${plural(read, "line")}, and ${read === 1 ? "it does not ask" : "none of them asks"} us for a part.`,
      };
    }
  }
}

/** What a message without parts is about: a quote of ours, an order, or what else they want. Null where we cannot tell, or nobody wants anything. */
function gistOf(open: OpenOrder, quotes: Quote[]): { title: string; words: string; note?: string } | null {
  const about = aboutOneOf(open, quotes);
  if (about) return { title: answerHeading(about.answer, open.result.header.po?.value), words: about.answer.words };
  const off = calledOffIn(open);
  if (off) return { title: CALLS_OFF, words: off.words };
  const left = leftOver(open);
  if (left.kind === "unclear" || asksForNothing(left)) return null;
  const { heading, note } = leftWords(left);
  return { title: heading, words: left.words, note };
}

/** What is open about it in a few words, for a list. */
export function briefOf({ kind, view, open, taken }: RunQuestion, quotes: Quote[] = []): string {
  const line = view?.line;
  switch (kind) {
    case "taken-back":
      return taken!.at.length > 1 || !taken!.words ? taken!.title : `${taken!.title}: \u201c${taken!.words}\u201d`;
    case "match": {
      const known = candidatesOn(view!);
      return known.length > 1 ? `${known.length} could fit` : `Perhaps ${line!.sku?.mpn}`;
    }
    case "unsaid":
      return "They did not say which";
    case "earlier":
      return "An order from before";
    case "unread":
      return "Not read";
    case "quantity":
      return "How many";
    case "above":
      return `${unitMoney(line!.price!.offered)}, ours ${unitMoney(line!.price!.own)}`;
    case "stock":
      return line!.stock!.short > 0 ? `${line!.sku!.mpn}, ${quantity(line!.stock!.short)} short` : `${line!.sku!.mpn} is late`;
    case "price":
    case "allow":
      return `${unitMoney(line!.unitPrice)}, floor ${unitMoney(line!.price!.floorPrice)}`;
    case "no-match":
      return "No match";
    case "empty":
      return whatItIs(open, quotes);
  }
}

/** What a message without parts is, in a few words. */
const whatItIs = (open: OpenOrder, quotes: Quote[]): string => gistOf(open, quotes)?.title ?? "No parts in it";

/** Their words, short enough for a list. For several lines at once, the words that took them off. */
export const wordsOf = ({ view, open, taken }: RunQuestion): string =>
  taken && taken.at.length > 1 ? (taken.words ?? severalOf(open, taken)) : view ? asWritten(view.read) : open.doc.title;

/** Which lines of the order it is about: "line 2", "lines 1, 2 and 4". Null for the whole message. */
export const placeOf = ({ view, taken }: RunQuestion): string | null =>
  taken && taken.at.length > 4 ? `${taken.at.length} lines` : view && atLines(taken?.at ?? [view.n]);

/* ------------------------------------------------------------------ */
/* What can be answered                                                */
/* ------------------------------------------------------------------ */

export type Act =
  /** lineIds are all it goes for, when that is more than the line in question. */
  | { do: "decide"; change: LineDecision; lineIds?: string[] }
  /** Goes to a manager with a reason. A manager's own is granted at once. */
  | { do: "ask"; price: number }
  /** A manager's answer to a rep, and the price to quote after a no. */
  | { do: "answer"; answer: Answer; hold?: number }
  /** Not a request, or not any more: out of the queue. lineIds are the lines that are left off with it. */
  | { do: "aside"; lineIds?: string[] }
  /** Leaves everything as it is. */
  | { do: "keep" }
  /** Needs a figure first. */
  | { do: "type"; what: "qty" | "price" }
  /** Asks a vendor for it. */
  | { do: "source" }
  /** Opens a message to whoever wrote, with everything that is not clear. */
  | { do: "reply" }
  /** Puts on file what they said about a quote. It asks for the PO, or for the reason, first. */
  | { do: "close"; answer: NamedAnswer; step: AnswerStep }
  /** Shows what they had on an earlier order, to set how many of each. */
  | { do: "look-back"; past: PastOrder }
  /** Puts those items on this order. */
  | { do: "repeat"; quoteId: string; items: Repeated[] };

export interface Choice {
  id: string;
  label: string;
  /** Shown by part number, maker and description instead of the label. */
  item?: Sku;
  /** What sets the item apart from the other choices: "30 A", "2-pole". */
  apart?: string[];
  confidence?: number;
  why?: string;
  /** The line as this choice would leave it. */
  after?: WorkingLine;
  /** Money kept against letting the price stand. */
  keeps?: number;
  /** What an earlier order came to. */
  total?: number;
  act: Act;
  /** The answer in a few words, for the list. */
  said: string;
}

/** How many of the closest items are listed for a line that is none of them. */
const CLOSEST = 2;

function itemChoices(view: LineView, limit = 4): Choice[] {
  const known = candidatesOn(view).flatMap((candidate) => {
    const sku = view.ctx.book.sku(candidate.skuId);
    return sku ? [{ candidate, sku }] : [];
  });
  const apart = differences(known.map(({ sku }) => sku));
  return known.slice(0, limit).map(({ candidate, sku }, i) => ({
    ...pick(view, sku),
    apart: apart[i],
    confidence: candidate.confidence,
    why: candidate.evidence.join(". "),
  }));
}

/** Taking an item, whether it was suggested or searched for. */
export const pick = (view: LineView, sku: Sku): Choice => ({
  id: `item:${sku.id}`,
  label: `Use ${sku.mpn}`,
  item: sku,
  after: whatIf(view, { skuId: sku.id, sourced: undefined }),
  act: { do: "decide", change: { skuId: sku.id, sourced: undefined } },
  said: sku.mpn,
});

export const leaveItOff: Choice = {
  id: "off",
  label: "Leave it off",
  act: { do: "decide", change: LEFT_OFF },
  said: "Left off",
};

/** Nothing we have, whatever it was read as. */
const notCarried: Choice = {
  id: "open",
  label: "We don't carry it",
  why: "The quote goes out for the rest, and offers to find a source for this one.",
  act: { do: "decide", change: { notCarried: true } },
  said: "Not carried",
};

const orderItIn: Choice = {
  id: "source",
  label: "Find a source",
  why: "Ask a vendor for a price, then sell it as a special order.",
  act: { do: "source" },
  said: "Special order",
};

const setAside: Choice = {
  id: "aside",
  label: "It is not a request",
  why: "Takes it out of the queue. It stays under Set aside.",
  act: { do: "aside" },
  said: "Set aside",
};

/** They took it back. A yes to that is what we would say, and it is theirs to say otherwise. */
function takenBackChoices(open: OpenOrder, { lineIds, leavesNothing }: TakenBack): Choice[] {
  const { length: n } = lineIds;
  return [
    leavesNothing
      ? { ...setAside, label: "Set the message aside", act: { do: "aside", lineIds: leavesNothing } }
      : { ...leaveItOff, label: n > 1 ? `Leave ${allOf(n)} off` : leaveItOff.label, act: { do: "decide", change: LEFT_OFF, lineIds } },
    {
      id: "back",
      label: n > 1 ? `Keep ${allOf(n)}` : "Keep it",
      why: `${n > 1 ? "They go" : "It goes"} on the quote all the same.`,
      act: { do: "decide", change: { removed: false }, lineIds },
      said: "Kept",
    },
    writeBack(open, `Ask ${writerOf(open) ?? "them"} first`),
  ];
}

const keepIt: Choice = {
  id: "keep",
  label: "Keep it in the inbox",
  why: "Someone answers it by hand.",
  act: { do: "keep" },
  said: "Kept in the inbox",
};

function writeBack(open: OpenOrder, label: string, message = "with what is not clear"): Choice {
  const own = open.doc.channel === "text" ? "phone" : "mail";
  return {
    id: "reply",
    label,
    why: `Opens a message ${message}, to send from your own ${own}.`,
    act: { do: "reply" },
    said: "",
  };
}

const ON_FILE: Record<AnswerStep, Pick<Choice, "label" | "why">> = {
  won: { label: "Mark as won", why: "Closes the quote, with their PO on it." },
  lost: { label: "Mark as lost", why: "Closes the quote, with the reason on it." },
  revise: { label: "Revise the quote", why: "Opens it with their words beside it. The run waits until you are back." },
};

/** What can be put on file about a quote once they have written. A question of theirs is answered first. */
function answerChoices(open: OpenOrder, { answer, steps }: FirstAnswer): Choice[] {
  const isAsked = answer.kind === "asks";
  const back = writeBack(open, "Write back", isAsked ? "about that quote" : "that says you have it");
  if (steps.length === 0) return [{ ...setAside, label: "Set the message aside" }, back, keepIt];
  const does = (isAsked ? steps : steps.slice(0, 1)).map((step): Choice => ({ id: step, ...ON_FILE[step], act: { do: "close", answer, step }, said: "" }));
  return isAsked ? [back, ...does, keepIt] : [...does, back, keepIt];
}

/** Only they can say what it is, so the choice is when to ask. */
function unclearChoices({ kind, open, view }: RunQuestion): Choice[] {
  const ask = writeBack(open, `Ask ${writerOf(open) ?? "them"} now`);
  const others = open.order.lines.some(({ id, sku, removed }) => id !== view!.line.id && sku && !removed);
  if (!others) return [ask, keepIt];
  return [
    {
      id: "open",
      label: "Ask on the quote",
      why: `The quote goes out for the rest and asks them ${kind === "unread" ? "what it says" : "what this is"}.`,
      act: { do: "decide", change: { approved: true } },
      said: "Asked on the quote",
    },
    ask,
  ];
}

/** "4 C240A, 6 TRCFD505 and 3 more" */
function brief(items: PastOrder["items"], most = 6): string {
  const named = items.slice(0, most).map(({ sku, qty }) => `${quantity(qty)} ${sku.mpn}`);
  const more = items.length - named.length;
  return more > 0 ? `${named.join(", ")} and ${more} more` : named.join(", ");
}

const pastChoice = (past: PastOrder): Choice => ({
  id: `past:${past.quoteId}`,
  label: `${past.won ? "What they ordered" : "What we quoted"} on ${weekdayDate(past.at)}`,
  why: `${brief(past.items)}. ${past.quoteId}.`,
  total: past.total,
  act: { do: "look-back", past },
  said: "",
});

/** The same again, with the counts set by hand. */
export const sameAgain = (past: PastOrder, items: Repeated[]): Choice => ({
  id: `past:${past.quoteId}`,
  label: `Add ${plural(items.length, "line")}`,
  act: { do: "repeat", quoteId: past.quoteId, items },
  said: `${plural(items.length, "line")} as on ${shortDate(past.at)}`,
});

function quantityChoices({ line, read }: LineView): Choice[] {
  const unit = line.sku?.uom ?? "";
  const set = (qty: number, why: string): Choice => ({
    id: `qty:${qty}`,
    label: `${quantity(qty)} ${unit}`.trim(),
    why,
    act: { do: "decide", change: { qty } },
    said: `${quantity(qty)} ${unit}`.trim(),
  });
  const { written } = read;
  return [
    ...(line.qty > 0 ? [set(line.qty, read.conversion ?? "As we read it.")] : []),
    ...(written.qty && written.qty !== line.qty
      ? [set(written.qty, `Exactly the figure they wrote, in our selling unit.`)]
      : []),
    { id: "type", label: "Another quantity", act: { do: "type", what: "qty" }, said: "" },
  ];
}

function lateChoice(view: LineView): Choice {
  const { stock, qty } = view.line;
  const { short, network, etaDays } = stock!;
  const wait = plural(etaDays, "day");
  return {
    id: "late",
    label:
      short === 0
        ? `Send it in ${wait}`
        : network > 0
          ? `Send ${quantity(network)} now and ${quantity(short)} in ${wait}`
          : `Send ${qty === 1 ? "it" : allOf(qty)} in ${wait}`,
    why: "The quote says when it ships.",
    after: whatIf(view, { acceptShort: true }),
    act: { do: "decide", change: { acceptShort: true } },
    said: short === 0 ? `Ships in ${wait}` : network > 0 ? `${quantity(short)} ship later` : `Ships in ${wait}`,
  };
}

function stockChoices(view: LineView): Choice[] {
  const { read, line, ctx } = view;
  const offered = line.offer?.skuId;
  const refused = read.noSubs || (line.offer?.blocked ?? false);
  const standIns = line
    .sku!.subs.flatMap((link) => {
      const sku = ctx.book.sku(link.skuId);
      return sku ? [{ link, choice: pick(view, sku) }] : [];
    })
    // One that is short as well is only worth showing when it is the best there is.
    .filter(({ link, choice }) => link.skuId === offered || !needsStandIn(choice.after!.stock!))
    .sort((a, b) => Number(b.link.skuId === offered) - Number(a.link.skuId === offered))
    .slice(0, 3)
    .map(({ link, choice }): Choice => ({
      ...choice,
      id: `sub:${link.skuId}`,
      act: { do: "decide", change: insteadOf(line.sku!, link) },
      why: refused ? `They wrote no substitutions, so ask them first. ${link.note}` : `${GRADE_LABEL[link.grade]}. ${link.note}`,
      said: `${choice.item!.mpn} instead`,
    }));
  return refused ? [lateChoice(view), ...standIns] : [...standIns, lateChoice(view)];
}

/** A price that clears the floor again, and what that keeps. */
function hold(view: LineView, price: number): Choice {
  const { floorPrice } = view.line.price!;
  const change = pricedAt(view, price);
  const after = whatIf(view, change);
  return {
    id: price === floorPrice ? "floor" : "usual",
    label: `Hold at ${unitMoney(price)}`,
    why: price === floorPrice ? "Our floor for this account." : "Our price for this account today.",
    after,
    keeps: after.extended - view.line.extended,
    act: { do: "decide", change },
    said: `Held at ${unitMoney(price)}`,
  };
}

function priceChoices(view: LineView, me: Pick<Person, "role">): Choice[] {
  const { line, decision } = view;
  const { tierPrice, floorPrice, recommended } = line.price!;
  const other = recommended === floorPrice ? tierPrice : floorPrice;
  const asked = unitMoney(line.unitPrice);
  const manager = isManager(me);
  return [
    hold(view, recommended),
    ...(other === recommended ? [] : [hold(view, other)]),
    ...(decision.exception?.status === "declined"
      ? []
      : [
          {
            id: "ask",
            label: manager ? `Approve ${asked}` : `Ask ${MANAGER.name} to approve ${asked}`,
            why: manager ? "Your name and the reason go on the record." : "The order waits until there is an answer.",
            after: line,
            act: { do: "ask", price: line.unitPrice },
            said: manager ? `Approved ${asked}` : `Asked for ${asked}`,
          } satisfies Choice,
        ]),
    { id: "type", label: "Another price", act: { do: "type", what: "price" }, said: "" },
  ];
}

function aboveChoices(view: LineView): Choice[] {
  const { own, offered } = view.line.price!;
  const at = (price: number, id: string, label: string, why: string, said: string): Choice => {
    const change = pricedAt(view, price);
    return { id, label, why, after: whatIf(view, change), act: { do: "decide", change }, said };
  };
  return [
    at(own, "usual", `Use our price, ${unitMoney(own)}`, "What this account pays for it.", `At our price, ${unitMoney(own)}`),
    at(offered, "theirs", `Keep ${unitMoney(offered)}`, "They mean what they wrote.", `Kept at ${unitMoney(offered)}`),
    { id: "type", label: "Another price", act: { do: "type", what: "price" }, said: "" },
  ];
}

function allowChoices(view: LineView): Choice[] {
  const { line } = view;
  const { recommended } = line.price!;
  const asked = unitMoney(line.unitPrice);
  return [
    {
      id: "allow",
      label: `Approve ${asked}`,
      why: "Your name and the reason go on the record.",
      after: line,
      act: { do: "answer", answer: { approved: true } },
      said: `Approved ${asked}`,
    },
    {
      ...hold(view, recommended),
      id: "decline",
      label: `Decline, and hold at ${unitMoney(recommended)}`,
      act: { do: "answer", answer: { approved: false }, hold: recommended },
      said: `Declined, held at ${unitMoney(recommended)}`,
    },
    { id: "type", label: "Approve another price", act: { do: "type", what: "price" }, said: "" },
  ];
}

/** Every way to answer, the one we would take first. quotes are all that were filed, for words about an earlier one. */
export function choicesFor(question: RunQuestion, me: Pick<Person, "role">, quotes: Quote[] = []): Choice[] {
  const { kind, view, open, taken } = question;
  switch (kind) {
    case "taken-back":
      return takenBackChoices(open, taken!);
    case "match":
      // Where several items fit we do carry it, so only which one is open.
      return [...itemChoices(view!), ...(fitsSeveral(view!.read) ? [] : [orderItIn, notCarried])];
    case "unsaid":
    case "unread":
      return unclearChoices(question);
    case "earlier":
      return [...pastOrders(quotes, open).map(pastChoice), ...unclearChoices(question)];
    case "quantity":
      return quantityChoices(view!);
    case "stock":
      return stockChoices(view!);
    case "above":
      return aboveChoices(view!);
    case "price":
      return priceChoices(view!, me);
    case "allow":
      return allowChoices(view!);
    case "no-match":
      return [notCarried, ...itemChoices(view!, CLOSEST), orderItIn];
    case "empty": {
      const about = aboutOneOf(open, quotes);
      if (about) return answerChoices(open, about);
      const off = calledOffIn(open);
      if (off) return [writeBack(open, "Write back", off.isNamed ? "that says you will look into it" : "that asks which order they mean"), keepIt, setAside];
      const left = leftOver(open);
      if (asksForNothing(left)) return [setAside, writeBack(open, "Write back", "to them"), keepIt];
      if (left.named) {
        const back = writeBack(open, "Write back", left.named.quoteId ? "that asks for a copy of the quote" : "that asks which quote it is for");
        return [back, keepIt, { ...setAside, label: "Set the message aside" }];
      }
      // Whoever asks something waits for an answer, parts or not.
      const isDue = left.kind === "question" || left.kind === "waiting";
      return [isDue ? writeBack(open, "Write back", "that says you will look into it") : writeBack(open, "Ask what they need"), keepIt, setAside];
    }
  }
}

/** The choice for a figure someone typed, or null while it is not usable. */
export function typedChoice({ kind, view }: RunQuestion, value: number | null, me: Pick<Person, "role">): Choice | null {
  if (!view || value === null || value <= 0) return null;
  if (kind === "quantity") {
    return {
      id: "type",
      label: `Set ${quantity(value)}`,
      act: { do: "decide", change: { qty: value } },
      said: `${quantity(value)} ${view.line.sku?.uom ?? ""}`.trim(),
    };
  }
  const price = view.line.price!;
  const change = pricedAt(view, value);
  const after = whatIf(view, change);
  const base = { id: "type", after, keeps: Math.max(0, after.extended - view.line.extended) };
  if (kind === "allow" && value < price.floorPrice) {
    return {
      ...base,
      label: `Approve ${unitMoney(value)}`,
      act: { do: "answer", answer: { approved: true, granted: value } },
      said: `Approved ${unitMoney(value)}`,
    };
  }
  if (value >= price.floorPrice) {
    return {
      ...base,
      label: `Use ${unitMoney(value)}`,
      act:
        kind === "allow"
          ? { do: "answer", answer: { approved: false }, hold: value }
          : { do: "decide", change },
      said: `Priced at ${unitMoney(value)}`,
    };
  }
  return {
    ...base,
    label: isManager(me) ? `Approve ${unitMoney(value)}` : `Ask for ${unitMoney(value)}`,
    act: { do: "ask", price: value },
    said: isManager(me) ? `Approved ${unitMoney(value)}` : `Asked for ${unitMoney(value)}`,
  };
}

/** Lead of the best candidate over the next one that makes it fair to take unseen. */
const CLEAR_LEAD = 15;

/**
 * Whether the first choice can be ticked for someone who accepts a whole group.
 * Null when it can; otherwise why this one is better looked at by itself.
 */
export function needsALook({ kind, view, issue, taken }: RunQuestion): string | null {
  if (taken?.leavesNothing) return "It is the whole message";
  if (kind === "allow") return "Someone asked for this price";
  if (issue?.code === "look-again") return "It read differently when it was decided on";
  if (kind === "unsaid" || kind === "earlier") return "Only they can say";
  if (kind === "unread") return "Somebody has to open it";
  if (kind === "above") return "They may mean the price they wrote";
  if (kind === "quantity" && view!.line.qty <= 0) return "No quantity to go on";
  if (kind !== "match") return null;
  const [first, second] = candidatesOn(view!);
  return first && second && first.confidence - second.confidence < CLEAR_LEAD ? "Two items fit about as well" : null;
}

/** Our suggestion, where a yes is all it takes: no form to fill in, no message to write. */
export function suggestionFor(question: RunQuestion, me: Pick<Person, "role">, quotes: Quote[] = []): Choice | null {
  const [first] = choicesFor(question, me, quotes);
  return first && ["decide", "answer", "aside"].includes(first.act.do) ? first : null;
}

export interface TakenFor {
  item: Sku | null;
  /** "3 EA" */
  qty: string | null;
  /** What was read and is not certain. */
  doubt: string | null;
}

/** What their words come to with this answer: the item, how many, and what is not certain about it. */
export function takenFor({ view, issue, taken }: RunQuestion, choice: Choice): TakenFor {
  if (taken && taken.at.length > 1) return { item: null, qty: null, doubt: `${taken.title}.` };
  if (!view) return { item: null, qty: null, doubt: null };
  const item = choice.item ?? view.line.sku;
  return {
    item,
    qty: item && view.line.qty > 0 ? `${quantity(choice.after?.qty ?? view.line.qty)} ${item.uom}` : null,
    doubt: issue?.severity === "check" ? issue.message : null,
  };
}

/** The groups where saying yes to all of them saves anything. */
export function acceptableGroups(list: RunQuestion[], me: Pick<Person, "role">, quotes: Quote[] = []): RunGroup[] {
  const yes = unanswered(list).filter((question) => suggestionFor(question, me, quotes));
  return GROUPS.filter((group) => yes.filter((question) => question.group === group).length > 1);
}

/* ------------------------------------------------------------------ */
/* Where the orders stand                                              */
/* ------------------------------------------------------------------ */

export interface Sorted {
  /** Nothing left to settle. A line without an item goes on the quote as that. */
  ready: OpenOrder[];
  /** A manager has the next move. */
  waiting: OpenOrder[];
  /** Questions were left open. */
  open: OpenOrder[];
  /** We carry none of it. */
  nothing: OpenOrder[];
  aside: OpenOrder[];
  filed: OpenOrder[];
}

export function sortOut(orders: OpenOrder[]): Sorted {
  const sorted: Sorted = { ready: [], waiting: [], open: [], nothing: [], aside: [], filed: [] };
  for (const open of orders) {
    const { work, order, readiness } = open;
    if (work.approved) sorted.filed.push(open);
    else if (work.setAside) sorted.aside.push(open);
    else if (readiness.kind === "ready" || readiness.kind === "partial") sorted.ready.push(open);
    else if (readiness.kind === "waiting") sorted.waiting.push(open);
    // They took all of it back, and nobody has said yes to that.
    else if (order.lines.some(({ leftOff }) => leftOff)) sorted.open.push(open);
    else if (quotable(order.lines).length === 0) sorted.nothing.push(open);
    else sorted.open.push(open);
  }
  return sorted;
}

/** A few words, or the name of a file, that may stand for a whole list. */
const MAY_BE_MOST: RunKind[] = ["earlier", "unread"];

/** Why an order that could go out does not start with a tick. Null when it does. quotes are all that were filed. */
export function heldBack(open: OpenOrder, list: RunQuestion[], quotes: Quote[] = []): Attention | null {
  const { doc } = open;
  const named = quoteNamed(open, quotes);
  if (named) return answerLabel(open, quotes) ?? { label: "Names a quote", detail: `${named.id} is on file already` };
  const passedOver = unanswered(list).find(({ docId, kind }) => docId === doc.id && MAY_BE_MOST.includes(kind));
  if (!passedOver?.view) return attentionOn(open);
  return { label: "Not answered", detail: `\u201c${asWritten(passedOver.view.read)}\u201d may be most of the order` };
}

/** What goes out with one press: everything that is ready and not held back. A tick by hand has the last word. */
export const isGoing = (open: OpenOrder, ticks: Record<string, boolean>, list: RunQuestion[], quotes: Quote[] = []): boolean =>
  ticks[open.doc.id] ?? heldBack(open, list, quotes) === null;

/** The orders one press files. Every screen of the run counts these and no others. */
export const goingOut = (ready: OpenOrder[], ticks: Record<string, boolean>, list: RunQuestion[], quotes: Quote[] = []): OpenOrder[] =>
  ready.filter((open) => isGoing(open, ticks, list, quotes));

/** While no order is ready: what they wait for, and who has the next move. */
export function beforeAnyIsReady({ open, waiting }: Sorted, me: Person): string {
  if (open.length > 0 || (waiting.length > 0 && me.role === "manager")) return "Answer what is open below, and it comes here.";
  if (waiting.length === 0) return "There is nothing in them to quote.";
  const [wait, come] = waiting.length === 1 ? ["It waits", "comes"] : ["They wait", "come"];
  return `${wait} for a manager's answer, and ${come} here after that.`;
}

/** Why there is nothing to quote on an order. */
export function whyNothing(open: OpenOrder, quotes: Quote[] = []): string {
  if (!hasParts(open)) return whatItIs(open, quotes);
  const { order } = open;
  if (order.lines.every(({ removed }) => removed)) return "Every line is left off";
  const lines = withoutItem(order);
  if (lines.some((line) => noMatchOf(line) === "unread")) return "We could not read what they sent";
  return lines.some(isUnclear) ? "They did not say which item" : "Nothing in it that we carry";
}

const FOUND: { kinds: RunKind[]; words: string }[] = [
  { kinds: ["taken-back"], words: "taken back" },
  { kinds: ["match", "unsaid", "earlier", "unread", "quantity", "above"], words: "to check" },
  { kinds: ["stock"], words: "short" },
  { kinds: ["price", "allow"], words: "under the floor" },
  { kinds: ["no-match"], words: "not in our catalog" },
];

/** What came out of one request: "2 to check, 1 short". questions are the open ones about it. */
export function resultOf(open: OpenOrder, questions: RunQuestion[], quotes: Quote[] = []): { words: string; settled: boolean } {
  if (!hasParts(open)) return { words: whatItIs(open, quotes), settled: false };
  if (questions.length > 0) {
    const found = FOUND.flatMap(({ kinds, words }) => {
      const n = questions.filter(({ kind }) => kinds.includes(kind)).length;
      return n > 0 ? [`${n} ${words}`] : [];
    });
    return { words: found.join(", "), settled: false };
  }
  if (open.readiness.kind === "waiting") return { words: "Waiting on a manager", settled: false };
  // Its lines are settled. Whether it goes out is another matter.
  const held = heldBack(open, questions, quotes);
  return { words: held?.label ?? "Everything settled", settled: held === null };
}

/** How many questions are open on these orders. A part to source is asked about on orders that are ready as well. */
export const questionsLeft = (list: RunQuestion[], orders: OpenOrder[]): number =>
  unanswered(list).filter(({ docId }) => orders.some(({ doc }) => doc.id === docId)).length;
