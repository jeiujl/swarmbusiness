import { at, DAY, dayDiff, DAYS, fmtDateShort, fmtSpoken, fmtTime, MINUTE, sameDay, sayAt, sayDay, weekday } from "../clock";
import { findContact } from "../data";
import { ask, card, nextUp, offer, patch, say, setEvent, setNudge, wait } from "../kit";
import { LEAD_IN, names, NEGATED, only, readFor, SMALL_TALK, wordList, type Pass, type Said } from "../reply";
import { capitalize, cleanForTitle, curl, joinNames, pick, slug } from "../text";
import type { Ask, CardMessage, OutboundCard, SimTime, Step, World } from "../types";
import { resolveMoment, timeOnly } from "../when";
import { event } from "../world";
import { holdOn } from "./later";

type OutboundAsk = Extract<Ask, { id: "outbound" }>;
export type DraftRequest = Omit<OutboundAsk, "id"> & { subject?: string };

const firstName = (to: string) => to.split(/[ ,]/)[0];
/** "Priya", or "the group" when it goes to several people. */
const whom = (to: string) => (/, | and /.test(to) ? "the group" : firstName(to));
const noun = (via: "text" | "email") => (via === "email" ? "email" : "text");

const outboundCard = (w: World, key: string): OutboundCard | undefined => {
  const m = w.messages.findLast((x): x is CardMessage => x.kind === "card" && x.key === key && x.card.kind === "outbound");
  return m?.card.kind === "outbound" ? m.card : undefined;
};

/** The nudge that sends a scheduled message, and back again. */
const nudgeFor = (key: string) => (key === "followup" ? key : `send-${key}`);
const cardFor = (nudge: string) => (nudge === "followup" ? nudge : /^send-(.+)$/.exec(nudge)?.[1]);

/** Show a message before it goes anywhere. Every outgoing text and email passes through here. */
export function draft(w: World, d: DraftRequest, lead: string, options = ["Send it", "Make it shorter", "Don’t send it"]): Step[] {
  const { subject, ...a } = d;
  const c: OutboundCard = { kind: "outbound", to: d.to, via: d.via, subject, body: d.body, state: "draft" };
  const old = outboundCard(w, d.key)?.state;
  return [
    // A second message to the same person replaces one that hasn't gone yet.
    ...(old === "draft" || old === "scheduled" ? [patch(d.key, { state: "discarded" })] : []),
    ...(old === "scheduled" ? [{ do: "nudge-status" as const, key: nudgeFor(d.key), status: "cancelled" as const }] : []),
    say(lead),
    card(c, d.key),
    ask({ id: "outbound", ...a }),
    offer(...options),
  ];
}

/* --------------------------------------------------------- "want me to send it?" */

const DRAFT_TALK = wordList(SMALL_TALK, `
  send text message email mail note draft version tone words wording him her them his their short shorter tighter trim cut brief briefer down funny funnier joke
  nice nicer friendly friendlier warm warmer polite politer kind kinder formal casual sweet sweeter more less bit little too long sound
`);
const DRAFT_QUESTIONS = wordList(DRAFT_TALK, `
  did does do is was are have has been will should who who's who'll whom when what what's which how why by from to going go goes gone sent sending say says said read show see
  already yet you should i now
`);

const AFTER_CALL = new RegExp(`^${LEAD_IN}(?:send (?:it|that|this|the (?:email|follow-?up|draft)) ?)?(?:right )?(?:after (?:the|my) (?:call|meeting)|when (?:it|the (?:call|meeting)|we)(?:'s| is|'re| are) (?:over|done|finished))$`);
const SEND_TO = new RegExp(`^${LEAD_IN}(?:(?:send|text|forward) (?:it|that|this) to|make (?:it|that) (?:go )?to|(?:i )?meant?(?: to)?|to) (?:my )?([\\p{L}'-]{2,20}(?: (?:shah|ellis|group))?)(?: (?:instead|please))*$`, "u");
/** "Jake", "actually, Mom instead": a name and nothing else answers "Who's waiting?" */
const JUST_A_NAME = new RegExp(`^${LEAD_IN}(?:just |only )?([\\p{L}'-]{2,20}(?: (?:shah|ellis))?)(?: (?:instead|please|i mean))*$`, "u");
const TO_TOO = new RegExp(`^${LEAD_IN}(?:(?:send|text|tell|email|message|forward)(?: (?:it|this|that) to)? (?:my )?([\\p{L}'-]{2,20})(?: (?:too|also|as well))+|(?:cc|include) (?:my )?([\\p{L}'-]{2,20})(?: (?:too|also|as well))*)$`, "u");
/** "Only Sam and Ana", "send it to Jake and Mom". */
const SEVERAL = new RegExp(`^${LEAD_IN}(?:(?:send|text|forward) (?:it|that|this) to |to |just |only )*([\\p{L}' ]+(?:,| and ).+?)(?: (?:instead|please|then))*$`, "u");
const LEAVE_OUT = new RegExp(`^${LEAD_IN}(?:(?:but )?(?:not|without|minus|except|skip|leave out)(?: to)? ([\\p{L}'-]{2,20})|leave ([\\p{L}'-]{2,20}) out(?: of it)?|(?:don't|do not) (?:send it to|include|text|tell) ([\\p{L}'-]{2,20}))$`, "u");
const BY_OTHER = new RegExp(`^${LEAD_IN}(?:(?:send|make) it (?:as |by |via )?(?:an? )?(email|text)(?: message)?(?: instead)?|(?:as |by |via )?(?:an? )?(email|text)(?: (?:it|him|her|them))? instead)$`);
const NOT_A_NAME = /^(?:me|you|him|her|them|it|that|this|myself|yourself|someone|somebody|anyone|the|a|do|say|be|go|send|work|drafts?|voicemail|tomorrow|tonight|today|later|now)$/;
const EVERYONE = /^(?:everyone|everybody|the group|all|both)$/;
const DICTATED = /^(?:(?:no|actually|ok(?:ay)?)[, ]+)?(?:change (?:it|that) to|change to|say|make it say|write|instead say)[: ]+(.+)$/i;
const ADDED = /^(?:(?:also|and) (?:say|mention|add)(?: that)?|(?:add|mention) that|(?:(?:also|and) )?tell (?:him|her|them)(?: that)?)[: ]+(.+)$|^(?:say|mention|add|write)[: ]+(.+?),? (?:too|also|as well)[.!]*$/i;
const SWAPPED = /^(?:change|replace|swap) ["“]?(.+?)["”]? (?:to|with|for) ["“]?(.+?)["”]?[.!]*$/i;
const ADD_WHAT = /^(?:(?:can|could) (?:i|we) )?(?:add|include|put in|leave) (?:a |some |another )?(?:note|message|line|something|words?|comment)(?: (?:to (?:it|that|him|her|them)|for (?:him|her|them)|in|too))*$/;

/** Their words, as a message: "i'll bring wine" goes out as "I’ll bring wine." */
function dictated(raw: string): string {
  const s = curl(capitalize(raw.trim().replace(/^["“]|["”]$/g, ""))).replace(/\bi\b(?=[’ ]|$)/g, "I");
  return /[.!?…)]$|\p{Extended_Pictographic}$/u.test(s) ? s : `${s}.`;
}

/**
 * Changing what a draft says, in their own words. "Say I'll be late" replaces
 * it. "Also say thanks" and "say thanks too" go on the end.
 */
export function reword(body: string, s: Said): { body?: string; line: string } | undefined {
  const swap = SWAPPED.exec(s.raw);
  const found = swap ? body.toLowerCase().indexOf(curl(swap[1]).toLowerCase()) : -1;
  if (swap && found >= 0) return { body: capitalize(body.slice(0, found) + curl(swap[2]) + body.slice(found + curl(swap[1]).length)), line: "Changed. Send it?" };
  const more = ADDED.exec(s.raw);
  if (more) return { body: `${body} ${dictated(more[1] ?? more[2])}`, line: "Added. Send it?" };
  const words = DICTATED.exec(s.raw)?.[1];
  if (words && !/^(?:yes|no|when|it|that|so|something|nothing)$/i.test(words)) {
    // The reader takes "also" off the front, but here it's the point.
    return /\b(?:also|and)\b/.test(s.all.slice(0, -s.t.length)) ? { body: `${body} ${dictated(words)}`, line: "Added. Send it?" } : { body: dictated(words), line: "Changed. Send it?" };
  }
  return ADD_WHAT.test(s.t) ? { line: "Sure. Text me “also say” and then the words." } : undefined;
}

const PLEASANTRY = "Hope your day’s going well!";
const PUNCHLINE = "This message was typed by a very small pilot.";

export function answerOutbound(w: World, a: OutboundAsk, s: Said, pass: Pass): Step[] | null {
  const { t, raw } = s;
  const said = readFor(w, a, s, pass);
  const marlow = event(w, "marlow");
  // The follow-up is written before the call it follows up on.
  const early = a.key === "followup" && marlow !== undefined && marlow.end > w.now;
  const go = early ? "Send it after the call" : "Send it";
  const after = a.key === "followup" || a.key === "move" ? "call" : a.key === "group" ? "dinner" : null;
  const again = (words: string, to: Partial<OutboundAsk> = {}) => [say(words), ask({ ...a, ...to }), offer(go, "Make it shorter", "Don’t send it")];
  const drop = (words: string) => [patch(a.key, { state: "discarded" }), say(words), ask(null), offer(...nextUp(w, after, 3))];
  const rewrite = (body: string, words: string) => [patch(a.key, { body }), ...again(words, { body })];

  if (pass !== "last") {
    if (marlow && AFTER_CALL.test(t) && (pass === "now" || a.key === "followup")) return schedule(w, a, marlow.end + 5 * MINUTE);
    if (said === "yes") return early && !/\b(?:now|right away|straight away|immediately|asap)\b/.test(t) ? schedule(w, a, marlow.end + 5 * MINUTE) : send(w, a, after);
    if (a.then === "move-call" && new RegExp(`^${LEAD_IN}(?:keep|leave) (?:it|that|the call)(?: (?:at|as|where) .+)?$`).test(t)) return drop("Leaving it where it is.");
    if (said === "no") return drop("Okay, it stays here.");
    if (said === "mine") return drop("Okay, that one’s yours. I won’t send anything.");
    if (said === "wait") {
      return holdOn(w, a, s, { about: `Send your ${noun(a.via)} to ${whom(a.to)}`, line: "Okay. It stays a draft until you say so." }, [go, "Make it shorter", "Don’t send it"]);
    }
    // "Send it tomorrow at 9" is a yes with a time on it.
    const timed = /\bsend (?:it|this|that|the (?:text|message|email|note))\b/.test(t) && !NEGATED.test(t) ? timeOnly(raw, w.now, `send text message email note off out ${a.to}`) : null;
    const at = timed ? resolveMoment(timed, w.now) : undefined;
    if (at !== undefined && at > w.now) return a.then === "move-call" ? again("I’d send this one now, so Priya can plan around it. Send it?") : schedule(w, a, at);

    const group = a.to.split(/, | and /);
    const listed = pass === "now" ? (SEVERAL.exec(t)?.[1] ?? "").split(/,? and |, ?/).map((x) => findContact(x.trim())) : [];
    const without = pass === "now" && group.length > 1 ? LEAVE_OUT.exec(t)?.slice(1).find(Boolean) : undefined;
    const kept = listed.length > 1 && listed.every((x) => x !== undefined) ? listed.map((x) => firstName(x!.name)) : without ? group.filter((x) => x.toLowerCase() !== without) : group;
    if (kept.length && joinNames(kept) !== a.to) {
      const who = joinNames(kept);
      const from = a.reply && kept.includes(a.reply.from) ? undefined : findContact(kept[0]);
      return [patch(a.key, { to: who }), ...again(`Just ${who}, then. Send it?`, { to: who, ...(from ? { reply: { from: kept[0], text: pick(from.replies, a.body) } } : null) })];
    }
    const too = pass === "now" ? TO_TOO.exec(t) : null;
    const also = too && findContact(too[1] ?? too[2]);
    if (also && !a.to.includes(firstName(also.name)) && a.then !== "move-call") {
      const both = joinNames([...group, firstName(also.name)]);
      return [patch(a.key, { to: both }), ...again(`Going to ${both}. Send it?`, { to: both })];
    }
    const other = pass === "now" ? BY_OTHER.exec(t) : null;
    if (other) {
      const via = (other[1] ?? other[2]) === "email" ? "email" : "text";
      return [patch(a.key, { via, subject: via === "email" ? subjectOf(a.body) : undefined }), ...again(via === "email" ? "As an email, then. Send it?" : "As a text, then. Send it?", { via })];
    }

    const lone = pass === "now" ? JUST_A_NAME.exec(t)?.[1] : undefined;
    const to = SEND_TO.exec(t)?.[1] ?? (lone && findContact(lone) ? lone : undefined);
    // There may be a draft to them already, from a little earlier.
    if (to && w.parked.some((p) => p.id === "outbound" && p !== a && names(p, to))) return null;
    if (to && !NOT_A_NAME.test(to)) {
      const all = EVERYONE.test(to);
      const known = all ? undefined : findContact(to);
      const name = all ? "Jake, Sam and Ana" : (known?.name ?? capitalize(to));
      const reply = known ? { from: firstName(name), text: pick(known.replies, a.body) } : undefined;
      return [patch(a.key, { state: "discarded" }), ...draft(w, { key: all ? "to-group" : `to-${slug(firstName(name))}`, to: name, via: known?.via ?? "text", body: a.body, reply }, `To ${whom(name)} instead. Send it?`)];
    }
    const changed = pass === "now" ? reword(a.body, s) : undefined;
    if (changed) return changed.body ? rewrite(changed.body, changed.line) : again(changed.line);
  }

  const wants = (hint: RegExp) => hint.test(t) && (pass === "last" ? !NEGATED.test(t) && t.split(" ").length <= 8 : pass === "now" && only(t, DRAFT_TALK));
  if (wants(/\b(?:short(?:er)?|tighter|trim|cut|brief(?:er)?|too long)\b/)) {
    const body = shorten(a.body);
    return body === a.body ? again("That’s as short as it gets. Send it?") : rewrite(body, "Tighter. Send it?");
  }
  if (wants(/\bfunn(?:y|ier)\b|\bjoke\b/)) return a.body.includes(PUNCHLINE) ? again("That’s my one joke. Send it?") : rewrite(`${a.body} ${PUNCHLINE}`, "Better. Send it?");
  if (wants(/\bnicer\b|\b(?:be|more|make it|sound|bit) nice\b|\bfriendl(?:y|ier)\b|\bwarmer?\b|\bpoliter?\b|\bkinder?\b|\bsweeter?\b|\bless formal\b/)) {
    return a.body.startsWith(PLEASANTRY) ? again("Any nicer and they’ll worry. Send it?") : rewrite(`${PLEASANTRY} ${a.body}`, "Warmer. Send it?");
  }

  if ((said === "asks" || pass === "last") && only(t, wordList(DRAFT_QUESTIONS, a.to))) {
    const is = (re: RegExp) => re.test(t);
    if (is(/\b(?:did|have) you\b|\b(?:is|was|has) (?:it|that|this|the (?:text|message|email))\b.*\b(?:sent|gone|send)\b/)) return again("Not yet. It goes when you say so.");
    if (is(/\bwho(?:'s|'ll|m)?\b/) && !is(/\bwho(?:'s| is) (?!it\b|this\b|that\b|the\b|getting\b)/)) return again(/, | and /.test(a.to) ? `${a.to}. Nobody else.` : `Just ${a.to}.`);
    if (is(/\bwhat (?:does|did|do|will|are)\b|\bwhat's\b|\bread\b|\bshow\b/)) return again(`It says: “${a.body}”`);
    if (is(/\bwhy\b/)) return again(a.then === "move-call" ? "It’s Priya’s time too, so nothing moves until she says yes." : `Because it goes to ${whom(a.to)}, and nothing goes out without your yes.`);
    if (is(/\bwhen\b/)) return again("The moment you say so, and not before.");
    if (is(/\bshould i\b/)) return again("I would. It’s clear, and it’s kind.");
  }
  return null;
}

/** A yes. The only way anything reaches another person. */
function send(w: World, a: OutboundAsk, after: "call" | "dinner" | null): Step[] {
  const first = firstName(a.to);
  const steps: Step[] = [patch(a.key, { state: "sent" })];
  if (!a.reply) {
    return [
      ...steps,
      say(pick([`Sent to ${first}. Pretend-sent, anyway: this is a demo, so ${first}’s phone stays quiet.`, `Done. In the demo it stops here, so ${first} won’t actually get it.`], a.to)),
      ask(null),
      offer(...nextUp(w, after, 3)),
    ];
  }
  steps.push(say("Sent."), wait(1300), patch(a.key, { state: "replied", reply: a.reply }));
  const ev = event(w, "marlow");
  if (a.then === "move-call" && ev) {
    const start = a.start ?? ev.start + 30 * MINUTE;
    const heads = start - 10 * MINUTE;
    const end = start + (ev.end - ev.start);
    return [
      ...steps,
      setEvent({ key: "marlow", title: ev.title, start, end, place: ev.place, people: ev.people, status: "confirmed" }),
      ...(heads > w.now ? [setNudge({ key: "marlow", title: "Marlow in 10 minutes", at: heads, detail: "Notes attached", status: "scheduled" })] : []),
      patch("prep", { start, end }),
      say(`Priya said yes. You’re on ${sameDay(start, w.now) ? "" : `${sayDay(start, w.now)} `}at ${fmtSpoken(start)}${heads > w.now ? `, and I moved your nudge to ${fmtSpoken(heads)}` : ""}.`),
      ask({ id: "call" }),
      offer("Draft the follow-up", ...nextUp(w, "call", 2)),
    ];
  }
  const waiting = a.key === "group" ? a.to.replace(/^Jake(?:, | and )/, "") : "";
  if (waiting && waiting !== a.to) {
    steps.push(
      say(`Jake’s in. I’ll tell you when ${waiting} ${/ and /.test(waiting) ? "answer" : "answers"}.`),
      setNudge({ key: "rsvp", title: `Hear back from ${waiting}`, trigger: "When they answer", status: "watching" }),
    );
  } else steps.push(say(`${a.reply.from} wrote back.`));
  return [...steps, ask(null), offer(...nextUp(w, after, 3))];
}

function schedule(w: World, a: OutboundAsk, sendAt: SimTime): Step[] {
  const followup = a.key === "followup";
  const title = followup ? `Send follow-up to ${firstName(a.to)}` : `Send your ${noun(a.via)} to ${whom(a.to)}`;
  return [
    patch(a.key, { state: "scheduled", sendAt, sendDay: sameDay(sendAt, w.now) ? undefined : dayDiff(sendAt, w.now) < 7 ? DAYS[weekday(sendAt)] : fmtDateShort(sendAt) }),
    setNudge({ key: nudgeFor(a.key), title, at: sendAt, detail: "Goes out unless you stop it", status: "scheduled" }),
    say(`It’ll go ${followup && sameDay(sendAt, w.now) ? `at ${fmtSpoken(sendAt)}` : sayAt(sendAt, w.now)}. Text me “hold it” if ${followup ? "the call goes sideways" : "you change your mind"}.`),
    ask(null),
    // Nobody waits until six to see it happen.
    offer(...(sendAt - w.now <= 3 * DAY ? [`Skip ahead to ${sameDay(sendAt, w.now) ? fmtTime(sendAt, "short") : sayDay(at(sendAt, 9), w.now)}`] : []), ...nextUp(w, followup ? "call" : null, 2)),
  ];
}

/* ------------------------------------------------- messages waiting for their time */

/** What a nudge sends when it comes due, if it's one of those. */
export function dueToSend(w: World, nudge: string): { key: string; line: string } | undefined {
  const key = cardFor(nudge);
  const c = key ? outboundCard(w, key) : undefined;
  return key && c?.state === "scheduled" ? { key, line: `Sent your ${noun(c.via)} to ${whom(c.to)}.` } : undefined;
}

type Sending = { key: string; c: OutboundCard; last: boolean };
/** The latest message that fits, and whether anything has been shown since. */
function latest(w: World, fits: (c: OutboundCard) => boolean): Sending | undefined {
  const cards = w.messages.filter((x): x is CardMessage => x.kind === "card");
  const m = cards.findLast((x) => x.key !== undefined && x.card.kind === "outbound" && fits(x.card));
  return m?.key && m.card.kind === "outbound" ? { key: m.key, c: m.card, last: m === cards.at(-1) } : undefined;
}

/** "Hold it": a scheduled message goes back to being a draft. "Send it now" doesn't wait for its time. */
export function stopSending(w: World, t: string): Step[] | null {
  const m = latest(w, (x) => x.state === "scheduled");
  if (!m) return null;
  const { c } = m;
  if (new RegExp(`^${LEAD_IN}(?:just )?(?:send|go ahead and send)(?: (?:it|that|this|the (?:email|text|message|follow-?up)))?(?: (?:now|right now|right away|straight away|immediately|asap|already|anyway|instead))+$`).test(t)) {
    const known = findContact(c.to);
    const a: OutboundAsk = { id: "outbound", key: m.key, to: c.to, via: c.via, body: c.body, reply: known ? { from: firstName(c.to), text: pick(known.replies, c.body) } : undefined };
    return [{ do: "nudge-status", key: nudgeFor(m.key), status: "cancelled" }, patch(m.key, { sendAt: undefined }), ...send(w, a, m.key === "followup" ? "call" : null)];
  }
  const what = `(?:it|that|this|them|the (?:email|text|message|follow-?up)|my (?:email|text|message|follow-?up)(?: to ${firstName(c.to).toLowerCase()})?)`;
  const stop = new RegExp(`^${LEAD_IN}(?:(?:hold|stop|cancel|pause|halt|unschedule|unsend)(?: ${what})|hold off(?: on ${what})?|(?:don't|do not) send ${what}|keep ${what} (?:as )?(?:a )?drafts?)(?: (?:please|yet|for now|now|anymore))*$`);
  if (!stop.test(t)) return null;
  const marlow = event(w, "marlow");
  const early = m.key === "followup" && marlow && marlow.end > w.now;
  return [
    patch(m.key, { state: "draft", sendAt: undefined }),
    { do: "nudge-status", key: nudgeFor(m.key), status: "cancelled" },
    say("Held. It’s a draft again, and it stays here until you say so."),
    ask({ id: "outbound", key: m.key, to: c.to, via: c.via, body: c.body }),
    offer(early ? "Send it after the call" : "Send it", "Make it shorter", "Don’t send it"),
  ];
}

const shorten = (body: string) => {
  const s = body.replace(/^(?:Hi|Hey|Hello) \w+,\s*/i, "").replace(/\s*(?:Same link|Hope your day’s going well!|Table’s under my name)\.?/g, "").trim();
  const parts = s.match(/[^.!?]+[.!?]+/g) ?? [s];
  const kept = parts.length > 2 ? parts.slice(1, 2) : parts.slice(0, 1);
  return capitalize(kept.join("").trim());
};

const WROTE_BACK = /\b(?:say|said|reply|replied|replies|respond|responded|response|answer|answered|write back|wrote back|text back|texted back|get back|got back|hear back|heard back|hear from|heard from|word from|news from)\b/;
const UNSEND = new RegExp(`^${LEAD_IN}(?:(unsend|recall|take back|pull back)|undo|cancel|delete)(?: (?:it|that|this|(?:the|my) (?:last )?(?:text|message|email)(?: to [\\p{L}'-]+)?))?$`, "u");

/** "What did Sam say?" and "unsend it", about something that's already out the door. */
export function afterSending(w: World, t: string): Step[] | null {
  if (/^(?:what|did|has|have|any)\b/.test(t) && WROTE_BACK.test(t) && !/\b(?:you|i)\b/.test(t)) {
    const m = latest(w, (c) => names({ id: "outbound", key: "", to: c.to, via: c.via, body: "" }, t.replace(WROTE_BACK, " ").replace(/\b(?:text|email|message|reply)\b/g, " ")) || /\b(?:he|she|they|anyone|anybody|there)\b/.test(t));
    if (!m) return null;
    const who = whom(m.c.to);
    const line = m.c.reply ? `${m.c.reply.from} said “${m.c.reply.text}”` : m.c.state === "scheduled" ? `It hasn’t gone yet. It goes ${sayAt(m.c.sendAt ?? w.now, w.now)}.` : m.c.state === "draft" ? "It’s still a draft. It goes when you say so." : m.c.state === "sent" ? `Nothing back from ${who} yet.` : `I never sent that one, so ${who} hasn’t seen it.`;
    return [say(line), offer(...nextUp(w, null, 3))];
  }
  const undo = UNSEND.exec(t);
  const gone = undo ? latest(w, (c) => c.state === "sent" || c.state === "replied") : undefined;
  if (!gone || (!undo![1] && !gone.last) || /, | and /.test(gone.c.to)) return null;
  return [say(`That one’s gone, and I can’t pull it back. What should I tell ${firstName(gone.c.to)} instead?`), ask({ id: "outbound-body", to: gone.c.to, via: gone.c.via }), offer("Ignore that last one", "Never mind")];
}

/** What went out last, for "tell Jake too". */
export const lastBody = (w: World): string | undefined => latest(w, (c) => c.state !== "discarded")?.c.body;

export const subjectOf = (body: string) => {
  const words = capitalize(cleanForTitle(body).replace(/^(?:about|that|to)\s+/i, "")).split(" ");
  return curl(words.slice(0, 6).join(" ") + (words.length > 6 ? "…" : ""));
};
