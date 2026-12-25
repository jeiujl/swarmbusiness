import { RECEIPT, receiptTotals, SCENARIOS, SKIP } from "../data";
import { ask, card, nextUp, offer, patch, played, remember, say, setNudge, skip, wait } from "../kit";
import { NEGATED, only, readFor, SMALL_TALK, wordList, type Pass, type Said } from "../reply";
import { capitalize, joinNames, money } from "../text";
import type { Ask, Eater, SplitShare, Step, World } from "../types";
import { memory, nudge } from "../world";
import { holdOn } from "./later";
import { reword } from "./outbound";

type ReceiptAsk = Extract<Ask, { id: "receipt" }>;
/** How the bill is split: down the middle, or by who had what. */
type Split = Pick<ReceiptAsk, "even" | "who">;

const LINES = RECEIPT.lines;
const eater = (s: Split, i: number): Eater => s.who?.[i] ?? LINES[i].who;
const had = (s: Split, who: Eater) => LINES.filter((_, i) => eater(s, i) === who).map((l) => l.short);
const BIRRIA = LINES.findIndex((l) => l.short === "double birria");

function cents(s: Split): { you: number; jake: number; total: number } {
  const r = receiptTotals(s.who);
  const half = Math.floor(r.total / 2);
  return s.even ? { you: r.total - half, jake: half, total: r.total } : r;
}
const jakesSide = (s: Split) => money(cents(s).jake);

/** Each slip lists its items with commas between, so shared ones pair up with an "and". */
function shares(s: Split): SplitShare[] {
  const { you, jake } = cents(s);
  const list = (who: "you" | "Jake") => {
    if (s.even) return "Half of everything";
    const [a, b, ...more] = had(s, "both");
    const items = [...had(s, who), ...(a ? [`half the ${b ? `${a} and ${b}` : a}`] : []), ...more.map((x) => `half the ${x}`)];
    return capitalize(items.join(", ") || "nothing");
  };
  return [{ who: "You", items: list("you"), cents: you }, { who: "Jake", items: list("Jake"), cents: jake }];
}

const plainText = (s: Split) => {
  const { total, jake } = cents(s);
  if (s.even) return `Lunch was ${money(total)} with tip, so ${money(jake)} each.`;
  return `Lunch was ${money(total)} with tip. Your side is ${money(jake)}.${eater(s, BIRRIA) === "Jake" ? " The double birria did that." : ""}`;
};
const funnyTexts = (s: Split) => {
  const amount = jakesSide(s);
  return [
    ...(eater(s, BIRRIA) === "Jake" ? [`Invoice for one (1) lunch: ${amount}. Itemized: double birria, extra salsa, zero regrets.`] : []),
    `You owe me ${amount}. I accept cash, transfers, or a written apology to the guacamole.`,
    `This is a formal notice. The churros have spoken. ${amount}, please.`,
  ];
};

export function receipt(w: World): Step[] {
  const total = receiptTotals().total;
  const done = nudge(w, "jake-pays");
  if (done) {
    return [
      say(done.status === "done" ? `That’s the ${RECEIPT.place} one again. Jake already paid you back for it.` : `That one’s already with Jake. I’ll tell you when it’s paid.`),
      offer(...nextUp(w, "receipt", 3)),
    ];
  }
  const split: Split = { even: /evenly/i.test(memory(w, "split-style")?.text ?? "") };
  return [
    played("receipt"),
    say(`${RECEIPT.place}, ${money(total)} with tax and tip.`),
    card({ kind: "split", place: RECEIPT.place, totalCents: total, note: noteFor(split), shares: shares(split), state: "draft" }, "split"),
    say(split.even ? "Even split, the way you like it with Jake. Shall I send this?" : "I went by what you each ordered. Shall I send Jake this?"),
    card({ kind: "outbound", to: "Jake", via: "text", body: plainText(split), state: "draft" }, "jake"),
    ask({ id: "receipt", ...split }),
    offer("Send it", "Make it funnier", otherWay(split)),
  ];
}
const noteFor = (s: Split) => (s.even ? "Split evenly" : "By what each of you ordered");
const otherWay = (s: Split) => (s.even ? "Split by what we ordered" : "Just split it evenly");

export const askForReceipt = (): Step[] => [
  say("Send me a photo of it and I’ll do the maths."),
  say("No receipt handy? Borrow this one."),
  ask({ id: "receipt-photo" }),
  offer(SCENARIOS.receipt.text),
];

const BILL_TALK = wordList(SMALL_TALK, `
  send text message jake jake's him his split bill receipt lunch tab even evenly equal equally half halves fifty down middle by item items itemized itemised order ordered what each we everyone had ate got
  between us both funny funnier joke playful silly fun normal plain plainer serious boring original back shorter simpler tone version one first old previous more less bit little too go with share shares
`);
const BILL_QUESTIONS = wordList(BILL_TALK, `
  did does was were are have has been should who who's when what's which how much why owe owes owed cost costs total pay pays paid tip tax tipped percent already sent sending going goes go say says said read show see you i now
  mine my side part he she they add adds up correct accurate right math maths numbers calculate calculated include included include includes
`);
/** For who had what, once the food itself is out of the sentence. */
const TABLE_MANNERS = wordList(`
  jake jake's jakes he he's his him had has have ate eat drank drink ordered order got get took finished wanted touched touch try tried shared share split halved half i i'm me my mine we us our both all only just
  the a an that those these this it its was were is are one ones some any none of and or too also actually no not didn't did don't never wasn't weren't isn't his her hers put move give charge for on to with between
  whole entire everything else nothing but please ok yes yeah so well oh wait sorry by himself myself alone down
`);

/** "Jake had the churros", "the guac was mine", "we shared the birria", "he only had the soda". */
function whoHadWhat(t: string, s: Split): { who: Record<number, Eater>; moved: number[]; to: Eater } | undefined {
  const named = LINES.flatMap((l, i) => (l.called.test(t) ? [i] : []));
  const rest = LINES.reduce((x, l) => x.replace(l.called, " "), t);
  if (!named.length || !only(rest, TABLE_MANNERS)) return undefined;
  const not = /\b(?:didn't|did not|don't|never|not|wasn't|weren't|isn't|none)\b/.test(rest);
  const shared = /\b(?:we|us|both|shared?|split|halved?|half|between)\b/.test(rest);
  const his = /\b(?:jake|jake's|jakes|he|he's|his|him|himself)\b/.test(rest);
  const mine = /\b(?:i|i'm|me|my|mine|myself)\b/.test(rest);
  // "Jake and I shared it" names both, and so does "that was mine, not Jake's", which could go wrong.
  const to: Eater | undefined = shared && !not ? "both" : his === mine || shared ? undefined : his !== not ? "Jake" : "you";
  if (!to) return undefined;
  const who: Record<number, Eater> = { ...s.who, ...Object.fromEntries(named.map((i) => [i, to])) };
  // "He only had the soda" says the rest wasn't his.
  if (/\b(?:only|just|nothing but)\b/.test(rest) && to !== "both" && !not) {
    LINES.forEach((_, i) => {
      if (!named.includes(i) && eater(s, i) === to) who[i] = to === "Jake" ? "you" : "Jake";
    });
  }
  return { who, moved: named, to };
}

export function answerReceipt(w: World, a: ReceiptAsk, s: Said, pass: Pass): Step[] | null {
  const { t } = s;
  const said = readFor(w, a, s, pass);
  const again = (words: string) => [say(words), ask(a), offer("Send it", "Make it funnier", otherWay(a))];
  const drop = (words: string) => [patch("jake", { state: "discarded" }), say(words), ask(null), offer(...nextUp(w, "receipt", 3))];

  if (said === "yes") return send(w, a);
  if (said === "no") return drop("Okay, not sending it. The split’s here if you want it later.");
  if (said === "mine" || (pass === "now" && /^(?:he|jake)(?:'s| has| just)? (?:already )?(?:paid|sent)(?: (?:me|it|that))?(?: (?:back|already|the money))*$/.test(t))) {
    return /\bpaid\b/.test(t) ? [patch("split", { state: "paid" }), ...drop("Then you’re square, and I won’t send him anything.")] : drop("Okay, that one’s yours. The split’s here if you need the numbers.");
  }
  // A time on it isn't a plain yes, and this one isn't worth a schedule.
  const timed = pass === "now" && /\bsend (?:it|this|that)\b.*\b(?:at|tomorrow|tonight|in|on|later)\b/.test(t) && !NEGATED.test(t);
  if (said === "wait" || timed) {
    return holdOn(w, a, timed ? { ...s, t: "ask me", raw: `ask me ${s.raw.replace(/^.*?\bsend (?:it|this|that)\b/i, "")}` } : s, { about: "Text Jake about lunch", line: "Okay. It stays a draft until you say so." }, ["Send it", "Make it funnier", "Don’t send it"]);
  }

  const wants = (hint: RegExp) => hint.test(t) && (pass === "last" ? !NEGATED.test(t) && t.split(" ").length <= 8 : only(t, BILL_TALK) && (pass === "now" || /\b(?:split|bill|receipt|tab|jake|lunch)\b/.test(t)));
  const now = w.messages.findLast((m) => m.kind === "card" && m.key === "jake");
  const body = now?.kind === "card" && now.card.kind === "outbound" ? now.card.body : plainText(a);

  const eaten = pass === "now" && said !== "asks" ? whoHadWhat(t, a) : undefined;
  if (eaten) {
    const next: Split = { even: false, who: eaten.who };
    const food = joinNames(eaten.moved.map((i) => LINES[i].short));
    const same = !a.even && eaten.moved.every((i) => eater(a, i) === eaten.to) && Object.keys(eaten.who).every((i) => eater(a, Number(i)) === eaten.who[Number(i)]);
    if (same) return again(eaten.to === "both" ? `The ${food} is already split between you. Send it?` : `That’s how I have it. Jake’s side is ${jakesSide(a)}. Send it?`);
    if (cents(next).jake === 0) return [patch("split", { shares: shares(next), note: noteFor(next) }), ...drop("Then it’s all yours, and there’s nothing to ask Jake for.")];
    return resplit(next, `Okay, ${food} ${{ you: "on you", Jake: "on Jake", both: "down the middle" }[eaten.to]}. That makes Jake’s side ${jakesSide(next)}. Send it?`);
  }

  if (wants(/\bfunn(?:y|ier)\b|\bjoke\b|\bplayful\b|\bsilly\b/)) {
    const jokes = funnyTexts(a);
    const i = jokes.indexOf(body);
    return [
      patch("jake", { body: jokes[(i + 1) % jokes.length] }),
      say(i < 0 ? "How’s that? Send it?" : "Okay, this one. Send it?"),
      ask(a),
      offer("Send it", "Funnier", otherWay(a)),
    ];
  }
  if (wants(/\beven(?:ly)?\b|\b50\/?50\b|\b50 50\b|\bfifty\b|\bhal(?:f|ves)\b|\bequal(?:ly)?\b|\bdown the middle\b/)) {
    return a.even ? again("It’s already even. Send it?") : resplit({ even: true }, `${jakesSide({ even: true })} each. I updated the text too. Send it?`);
  }
  if (wants(/\bwhat (?:we|each|everyone)\b|\bby item\b|\bitemi[sz]ed\b|\border(?:ed)?\b/)) {
    return a.even ? resplit({ even: false }, `Back to who ordered what. Jake’s side is ${jakesSide({ even: false })}. Send it?`) : again("That’s how it’s split now. Send it?");
  }
  if (wants(/\b(?:normal|plainer|plain|serious|back|original|shorter|simpler)\b/)) {
    return body === plainText(a) ? again("That’s as short as it gets. Send it?") : [patch("jake", { body: plainText(a) }), ...again("Back to the plain one. Send it?")];
  }

  const changed = pass === "now" ? reword(body, s) : undefined;
  if (changed) return [...(changed.body ? [patch("jake", { body: changed.body })] : []), ...again(changed.line)];

  const line = said === "asks" || pass === "last" ? askReceipt(a, t, body) : null;
  return line ? again(line) : null;
}

/** Anything the receipt itself can answer. */
function askReceipt(a: ReceiptAsk, t: string, body: string): string | null {
  const is = (re: RegExp) => re.test(t);
  const c = cents(a);
  const dish = LINES.findIndex((l) => l.called.test(t));
  if (is(/^who(?:'s| is| was)?\b.*\b(?:had|has|got|ordered|order|ate|drank)\b|^whose\b|\bwho ordered\b/)) {
    if (dish < 0) return "That’s not on this receipt.";
    const who = eater(a, dish);
    return { you: `The ${LINES[dish].short}? That was you.`, Jake: `The ${LINES[dish].short}? That was Jake.`, both: `You two split the ${LINES[dish].short}.` }[who];
  }
  if (is(/\bhow much\b|\bcosts?\b|\bprices?\b/) && dish >= 0) return `${money(LINES[dish].cents)} for the ${LINES[dish].short}, before tax and tip.`;
  if (!only(LINES.reduce((x, l) => x.replace(l.called, " "), t), BILL_QUESTIONS)) return null;

  const { tax, tip, total } = receiptTotals(a.who);
  if (is(/\bwhat did (?:i|we|he|jake|you|they)\b.*\b(?:have|order|get|eat)\b|\bwhat's on (?:it|the (?:bill|receipt))\b/)) {
    const list = (who: "you" | "Jake") => joinNames(had(a, who).map((x) => `the ${x}`)) || "nothing on your own";
    return is(/\b(?:he|jake)\b/) ? `Jake had ${list("Jake")}.` : is(/\bi\b/) ? `You had ${list("you")}.` : `You had ${list("you")}. Jake had ${list("Jake")}.`;
  }
  if (is(/\btip(?:ped)?\b/)) return `It’s in there. 20% is ${money(tip)}, and it follows what each of you ordered.`;
  if (is(/\btax\b/)) return `It’s in there, ${money(tax)} of it.`;
  if (is(/\b(?:did|have) you\b.*\b(?:send|sent|text|message)\b|\b(?:is|was|has) (?:it|that|this|the text)\b.*\b(?:sent|gone|send)\b/)) return "Not yet. It goes when you say so.";
  if (is(/\b(?:right|correct|accurate|add(?:s)? up|sure|how did you|calculated?|maths?)\b/) && !is(/\bhow much\b/)) return `It adds up to the cent: ${money(c.you)} and ${money(c.jake)} make ${money(total)}.`;
  if (is(/\b(?:mine|my (?:side|share|part|half)|do i (?:owe|pay)|i owe)\b/)) return `Yours is ${money(c.you)}, and Jake’s is ${money(c.jake)}.`;
  if (is(/\bhow much\b|\bcosts?\b|\btotal\b|\bowes?\b|\bpay\b|\bshares?\b|\bside\b|\bpart\b/)) return `Jake’s side is ${money(c.jake)}, out of ${money(total)} with tip.`;
  if (is(/\bwho(?:'s)?\b/)) return "Just Jake. Nobody else had lunch.";
  if (is(/\bwhat (?:does|did|do|are|will)\b|\bwhat's\b|\bread\b|\bshow\b/)) return `It says: “${body}”`;
  if (is(/\bwhen\b/)) return "The moment you say so, and not before.";
  if (is(/\bshould i\b/)) return eater(a, BIRRIA) === "Jake" ? "I would. The double birria wasn’t yours." : "I would. Lunch was a joint effort.";
  return null;
}

function resplit(next: Split, words: string): Step[] {
  return [
    patch("split", { shares: shares(next), note: noteFor(next) }),
    patch("jake", { body: plainText(next) }),
    say(words),
    ask({ id: "receipt", ...next }),
    offer("Send it", "Make it funnier", otherWay(next)),
  ];
}

function send(w: World, a: ReceiptAsk): Step[] {
  const amount = jakesSide(a);
  return [
    patch("jake", { state: "sent" }),
    patch("split", { state: "requested" }),
    say("Sent. I’ll keep an eye out for the money."),
    setNudge({ key: "jake-pays", title: `${amount} from Jake`, trigger: "Until it’s paid", status: "watching" }),
    remember({ key: "split-style", topic: "money", text: a.even ? "Splits with Jake go evenly" : "Splits with Jake go by what you ordered", source: "How you split lunch" }),
    wait(1200),
    skip(SKIP.jakePays),
    patch("jake", { state: "replied", reply: { from: "Jake", text: "paid. worth every taco" } }),
    patch("split", { state: "paid" }),
    { do: "nudge-status", key: "jake-pays", status: "done", detail: "Paid" },
    say(`Jake paid you ${amount}. You’re square.`),
    ask(null),
    offer(...nextUp(w, "receipt", 3)),
  ];
}

/** "Did Jake pay me?" once it's been asked for. */
export function paidYet(w: World, t: string): Step[] | null {
  const n = nudge(w, "jake-pays");
  if (!n || !/^(?:did|has|have) (?:jake|he) (?:pay|paid|sent|send|settled?)\b|^(?:jake|he) paid(?: me)?(?: (?:back|yet))?$|^(?:am i|are we) (?:square|even)\b|\bwhat does jake owe\b/.test(t)) return null;
  return [say(n.status === "done" ? `Yes, ${n.title.replace(/ from Jake$/, "")}. You’re square.` : "Not yet. I’ll tell you the minute it lands."), offer(...nextUp(w, "receipt", 3))];
}
