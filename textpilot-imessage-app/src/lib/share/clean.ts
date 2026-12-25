import { step } from "@/lib/sim/simulate";
import { HIDDEN, isSensitive, maskForSharing } from "@/lib/sim/text";
import type { Input, SimTime, World } from "@/lib/sim/types";
import { createWorld } from "@/lib/sim/world";
import { traceTurn } from "./trace";

/*
 * What may leave the visitor's browser. Everything shared, drawn or put in a
 * link is replayed from the output of publicLog, never from the live thread, so
 * the preview shows exactly what other people will see.
 */

/** One text the way strangers may see it. */
export const publicText = (text: string) => (isSensitive(text) ? HIDDEN : maskForSharing(text));

/** The same for everything inside a stored reply. */
const publicValue = <T>(value: T): T =>
  JSON.parse(JSON.stringify(value), (_, v: unknown) => (typeof v === "string" ? publicText(v) : v)) as T;

type Text = Extract<Input, { t: "text" }>;

/** What was said back, for telling two replies apart. */
const replyTo = (w: World) =>
  w.messages.filter((m) => m.turn === w.turn && m.from === "pilot" && m.kind === "text").map((m) => (m.kind === "text" ? m.text : "")).join("\n");

/** Sign-ups and STOP or START are between the visitor and us. */
function isPrivate(input: Text, mine: World, shown: World): boolean {
  if (input.outcome || mine.paused) return true;
  const { steps, after } = traceTurn(shown, input);
  const aside = steps.some((s) => s.do === "pause" || (s.do === "effect" && s.effect.type === "waitlist") || (s.do === "ask" && s.ask?.id === "waitlist"));
  // An answer to "what's your email?" makes no sense without the question, which has already been left out.
  return aside || (mine.ask?.id === "waitlist" && replyTo(step(mine, input)) !== replyTo(after));
}

type Keyed = { key: string; text?: string; title?: string };

/** Keys are made from what was typed, so a masked text gives its memory or reminder a different one. */
function sameItem(key: string, mine: Keyed[], shown: Keyed[]): string | undefined {
  if (shown.some((x) => x.key === key)) return key;
  const item = mine.find((x) => x.key === key);
  const words = item && maskForSharing(item.text ?? item.title ?? "");
  return words ? shown.find((x) => (x.text ?? x.title) === words)?.key : undefined;
}

/** The same input for the public replay, or null to leave it out. */
function publish(input: Input, mine: World, shown: World, turns: Map<number, number>): Input | null {
  const keyed = (list: "memories" | "tasks" | "nudges", key: string) => sameItem(key, mine[list], shown[list]);
  switch (input.t) {
    case "text": {
      if (isPrivate(input, mine, shown)) return null;
      const text = publicText(input.text);
      const out: Text = { ...input, text, ...(input.answer ? { answer: publicValue(input.answer) } : null) };
      // Masking can turn an ordinary text into a sign-up, so look at the result as well.
      return text === input.text || !isPrivate(out, shown, shown) ? out : null;
    }
    case "forget": {
      const key = keyed("memories", input.key);
      return key ? { ...input, key } : null;
    }
    case "task": {
      const key = keyed("tasks", input.key);
      return key ? { ...input, key } : null;
    }
    case "nudge":
    case "fire": {
      const key = keyed("nudges", input.key);
      return key ? { ...input, key } : null;
    }
    case "react": {
      const from = mine.messages.find((m) => m.id === input.messageId);
      const turn = from && turns.get(from.turn);
      if (!from || turn === undefined) return null;
      const place = mine.messages.filter((m) => m.turn === from.turn).indexOf(from);
      const to = shown.messages.filter((m) => m.turn === turn)[place];
      return to && to.kind === from.kind && to.from === from.from ? { ...input, messageId: to.id } : null;
    }
  }
}

/**
 * A visitor's log with personal details masked, and sign-ups and STOP or START
 * taken out. Can also cut it down to some of its inputs.
 */
export function publicLog(base: SimTime, log: Input[], keep: (index: number) => boolean = () => true): Input[] {
  let mine = createWorld(base);
  let shown = createWorld(base);
  const turns = new Map([[0, 0]]);
  const out: Input[] = [];
  for (const [i, input] of log.entries()) {
    const kept = keep(i) ? publish(input, mine, shown, turns) : null;
    mine = step(mine, input);
    if (!kept) continue;
    shown = step(shown, kept);
    if (kept.t === "text" || kept.t === "fire") turns.set(mine.turn, shown.turn);
    out.push(kept);
  }
  return out;
}
