import { at, dayStart, fmtSpoken, fmtTime, HOUR, MINUTE, sameDay, sayClock, sayDay, sayDuration } from "../clock";
import { MARLOW } from "../data";
import { ask, card, nextUp, offer, played, remember, say, setNudge, setTask } from "../kit";
import { LEAD_IN, NEGATED, only, readReply, SMALL_TALK, wordList, type Pass, type Said } from "../reply";
import type { Ask, SimTime, Step, World } from "../types";
import { timeOnly } from "../when";
import { conflict, event, task } from "../world";
import { draft } from "./outbound";

type CallAsk = Extract<Ask, { id: "call" }>;

export function call(w: World): Step[] {
  const ev = event(w, "marlow");
  const steps: Step[] = [played("call")];
  if (!ev) {
    return [say("You took Marlow off today’s calendar. Want it back at 3?"), ask({ id: "event-pick", title: MARLOW.title, start: at(w.base, 15), end: at(w.base, 15, 30) }), offer("Yes, put it back", "No, leave it")];
  }
  if (ev.end <= w.now) {
    return [...steps, say("That one’s behind you. Want me to draft the follow-up to Priya?"), ask({ id: "call", about: "followup" }), offer("Draft the follow-up", "What did we say last time?")];
  }
  const gap = ev.start - w.now;
  const soon = gap > 0 && gap <= 45 * MINUTE;
  const heads = ev.start - 10 * MINUTE;
  return [
    ...steps,
    say(`${soon ? `You have ${sayDuration(gap)}. ` : ""}${sayClock(ev.start)}, Marlow Goods. It’s the renewal, with Priya and Tom.`),
    card({ kind: "prep", title: "Marlow Goods", start: ev.start, end: ev.end, people: MARLOW.people, sections: MARLOW.sections }, "prep"),
    ...(task(w, "marlow-terms")
      ? [say("Same notes as before. You’ve got this.")]
      : [
          setTask({ key: "marlow-terms", title: "Decide on quarterly billing for Marlow", due: ev.start - 15 * MINUTE, done: false }),
          ...(heads > w.now ? [setNudge({ key: "marlow", title: "Marlow in 10 minutes", at: heads, detail: "Notes attached", status: "scheduled" })] : []),
          remember({ key: "marlow-terms", topic: "work", text: "Marlow wants to pay quarterly", source: "Your last call with Priya" }),
          say(`You still owe Priya an answer on billing, so that’s top of your list.${heads > w.now ? ` I’ll text you at ${fmtSpoken(heads)}.` : ""}`),
        ]),
    ask({ id: "call" }),
    offer("Draft the follow-up", `Move it to ${fmtSpoken(ev.start + 30 * MINUTE)}`, "What did we say last time?"),
  ];
}

const CALL = "call meeting it that this one marlow goods priya tom renewal my the our 3 3pm o'clock video";
const CALL_TALK = wordList(SMALL_TALK, CALL, `
  move push reschedule shift change bump delay slide start back up forward earlier later out off until till minutes minute mins min hour hours half quarter
  another more extra draft write follow followup up email note send after with for her him them
`);
const CALL_QUESTIONS = wordList(CALL_TALK, `
  what what's when when's where where's who who's how is are does did do was were will long on there coming joining attending owe want wants need expect last time say said talk talked discuss discussed agree agreed
  about we i they she he notes again show link ready prepared billing quarterly rate price should lead open bring mention phone number dial join remember forget tell person people name names role roles
`);
const MOVE = new RegExp(`^${LEAD_IN}(?:can we |could we |let's )?(?:move|push|reschedule|shift|change|bump|delay|slide|start|make)\\b`);
const DROP = new RegExp(`^${LEAD_IN}(?:cancel|call off|scrap|kill|drop|delete) (?:it|this|that)$`);
const BY = /\b(\d+|an?|half an?)\s*(minutes?|mins?|hours?|hrs?)\b/;

export function answerCall(w: World, a: CallAsk, s: Said, pass: Pass): Step[] | null {
  const { t } = s;
  if (pass === "before") return null;
  const ev = event(w, "marlow");
  const strict = only(t, CALL_QUESTIONS);
  const open = [ask({ id: "call" }), offer("Draft the follow-up", "What did we say last time?", ...nextUp(w, "call", 1))];

  if (strict && /\blast (?:time|call|meeting)\b|\bwhat did (?:we|she|he|they|priya|tom) (?:say|discuss|talk|agree|want|need)\b|\bnotes\b/.test(t)) {
    return [
      say("From your notes last time:"),
      card({ kind: "facts", title: "Last call with Marlow", items: MARLOW.lastTime }, "last-call"),
      ask({ id: "call" }),
      offer("Draft the follow-up", ...(ev && ev.start > w.now ? [`Move it to ${fmtSpoken(ev.start + 30 * MINUTE)}`] : []), ...nextUp(w, "call", 1)),
    ];
  }
  if (only(t, CALL_TALK) && !NEGATED.test(t) && /\bfollow(?:[- ]?up|up)?\b|^(?:draft|write)\b|\bafter (?:the|my) (?:call|meeting)\b/.test(t)) return followUp(w);

  if (ev && ev.start > w.now) {
    if (MOVE.test(t) && only(t, CALL_TALK) && !NEGATED.test(t)) return moveTo(w, s, ev.start);
    // "What time instead?" "4". Out of the blue it has to be a day and a time: "tomorrow at 3".
    const when = timeOnly(s.raw, w.now, CALL);
    if (when && (a.about === "time" || (when.explicitDay && when.explicitTime))) return moveTo(w, s, ev.start);
    if (DROP.test(t)) {
      const mine = `Cancel my ${fmtTime(ev.start, "short")}`;
      return [say("Take the whole call off your calendar? I can tell Priya, too."), ask({ id: "suggest", text: mine }), offer(mine, "Leave it")];
    }
  }

  const said = readReply(w, s, pass);
  if (a.about === "time" && (said === "no" || said === "wait" || said === "mine" || /^(?:leave|keep) (?:it|that|the call)\b/.test(t))) {
    return [say("Leaving it where it is."), ask({ id: "call" }), offer("Draft the follow-up", ...nextUp(w, "call", 2))];
  }
  switch (said) {
    case "yes":
      return a.about === "followup" ? followUp(w) : a.about === "time" ? [say("To when?"), ask(a), offer("4 PM", "Leave it")] : null;
    case "no":
    case "mine":
      return a.about === "followup"
        ? [say("Okay, no follow-up."), ask(null), offer(...nextUp(w, "call", 3))]
        : [say("You’re set, then. Good luck in there."), ask(null), offer(...nextUp(w, "call", 3))];
    case "wait":
      return a.about === "followup" ? [say("No rush. Say “draft the follow-up” and it’s yours."), ask({ id: "call" }), offer(...nextUp(w, "call", 3))] : null;
    case "asks": {
      if (!strict || !ev) return null;
      const line = /\bwho\b/.test(t)
        ? /\btom\b/.test(t)
          ? "Tom Ellis runs finance at Marlow. He started this spring, and he asked about paying quarterly."
          : /\bpriya\b/.test(t)
            ? "Priya Shah runs operations at Marlow. She decides on the renewal, and she has a hard stop."
            : `${MARLOW.people.map((p) => p.name).join(" and ")}. Priya decides, Tom pays.`
        : /\bhow long\b/.test(t)
          ? "Half an hour, and Priya has a hard stop."
          : /\bwhat (?:do|does|will|should)\b|\bexpect\b|\babout\b|\bbilling\b|\bowe\b/.test(t)
            ? "Whether they can pay quarterly. Your best move is yes, if they sign for twelve months."
            : /\bwhen\b|\btime\b/.test(t)
              ? `${sayDay(ev.start, w.now)} at ${fmtSpoken(ev.start)}.`.replace(/^t/, "T")
              : /\bwhere\b|\blink\b|\bphone\b|\bnumber\b|\bdial\b|\bjoin\b/.test(t)
                ? "By video. The link’s in the invite."
                : null;
      return line ? [say(line), ...open] : null;
    }
    default:
      return null;
  }
}

function followUp(w: World): Step[] {
  const ev = event(w, "marlow");
  const over = !ev || ev.end <= w.now;
  return draft(w, {
    key: "followup",
    to: "Priya Shah",
    via: "email",
    subject: "Marlow renewal",
    body: "Hi Priya, thanks for the time today. As promised: quarterly billing works on a twelve-month term, same rate. I’ll send the paperwork this afternoon.",
  }, over ? "Here’s a draft. Send it?" : "Here’s one for right after. It won’t go until you say so.", [over ? "Send it" : "Send it after the call", "Make it shorter", "Don’t send it"]);
}

/** A new time for a move that's already written up: "make it 4 instead". */
export function answerMove(w: World, s: Said): Step[] | null {
  const ev = event(w, "marlow");
  if (!ev || ev.start <= w.now || NEGATED.test(s.t) || /\bsend\b/.test(s.t)) return null;
  const when = timeOnly(s.raw, w.now, wordList(CALL_TALK, "instead"));
  return when?.explicitTime || when?.explicitDay || (MOVE.test(s.t) && only(s.t, CALL_TALK) && BY.test(s.t)) ? moveTo(w, s, ev.start) : null;
}

/** "Move it to 4", "push it back half an hour", "make it 3:30". */
function moveTo(w: World, s: Said, from: SimTime): Step[] {
  const by = BY.exec(s.t);
  if (by) {
    const n = ({ a: 1, an: 1, "half a": 0.5, "half an": 0.5 } as Record<string, number>)[by[1]] ?? Number(by[1]);
    const back = /\b(?:up|forward|earlier)\b/.test(s.t) ? -1 : 1;
    return moveCall(w, from + back * n * (by[2].startsWith("h") ? HOUR : MINUTE));
  }
  const when = timeOnly(s.raw.replace(/\b(?:my|the) (?:3|3 ?pm|three)(?: o[’']clock)?\b/i, " "), w.now, CALL_TALK);
  if (!when || (!when.explicitTime && !when.explicitDay)) {
    return /\b(?:later|back|earlier|up)\b/.test(s.t) ? moveCall(w, from + (/\b(?:earlier|up)\b/.test(s.t) ? -30 : 30) * MINUTE) : askWhen("To when?", from);
  }
  const clock = when.explicitTime && when.at !== undefined ? when.at - dayStart(when.at) : from - dayStart(from);
  return moveCall(w, (when.explicitDay ? when.day! : dayStart(from)) + clock);
}

const askWhen = (line: string, from: SimTime): Step[] => [say(line), ask({ id: "call", about: "time" }), offer(`Move it to ${fmtSpoken(from + 30 * MINUTE)}`, "Leave it")];

/** Moving a client means asking the client. The calendar only changes once Priya says yes. */
export function moveCall(w: World, start: SimTime): Step[] {
  const ev = event(w, "marlow")!;
  const busy = conflict(w, start, start + (ev.end - ev.start), "marlow");
  if (start <= w.now) return askWhen("That’s already gone by. What time instead?", ev.start);
  if (start === ev.start) return askWhen(`It’s already ${sameDay(start, w.now) ? "" : `${sayDay(start, w.now)} `}at ${fmtSpoken(start)}. What time instead?`, ev.start);
  if (busy) return askWhen(`You have ${busy.title} then, until ${fmtSpoken(busy.end)}. What time instead?`, ev.start);
  const same = sameDay(start, ev.start);
  return draft(w, {
    key: "move",
    to: "Priya Shah",
    via: "text",
    body: `Hi Priya, could we start at ${fmtSpoken(start)}${same ? "" : ` ${sayDay(start, w.now)}`} instead of ${fmtSpoken(ev.start)}? Same link.`,
    reply: { from: "Priya", text: `${fmtSpoken(start)} is actually better for me. See you then.` },
    then: "move-call",
    start,
  }, "Priya has to agree first. Send this?", ["Send it", `Keep it at ${fmtSpoken(ev.start)}`]);
}
