import { plan, ring } from "./brain";
import { MINUTE } from "./clock";
import { patch, say } from "./kit";
import { dueToSend } from "./scenarios";
import type { Input, Outcome, SimTime, Step, World } from "./types";
import { applyStep, createWorld, markRead, MAX_TEXT, receive, record } from "./world";

/** Apply a whole reply at once. */
export const applyAll = (w: World, steps: Step[]): World => steps.reduce(applyStep, w);

/** What to say instead of "you're on the list" when they aren't. */
export const CORRECTION: Record<Outcome, string | undefined> = {
  saved: undefined,
  demo: "Thanks. This demo isn’t connected to a real list yet, so nothing was saved.",
  failed: "That didn’t save, and that’s on my end. Mind trying the form on this page?",
};

/** Swaps a reply that claims success for one that says what really happened. */
export function correct(steps: Step[], outcome: Outcome): Step[] {
  const line = CORRECTION[outcome];
  return line ? [say(line), ...steps.filter((s) => s.do !== "say" && s.do !== "effect")] : steps;
}

/** One visitor action and everything the assistant does about it, with no waiting. */
export function step(w: World, input: Input): World {
  switch (input.t) {
    case "text": {
      const now = input.m === undefined ? w.now : Math.max(w.now, w.base + input.m * MINUTE);
      const heard = markRead(receive({ ...w, now }, input.text, input.scenario, input.auto));
      if (input.answer) return answered(applyAll(heard, input.answer), input.answer);
      const steps = plan(heard, input.text.slice(0, MAX_TEXT), input.scenario);
      if (!input.outcome) return applyAll(heard, steps);
      return note(applyAll(heard, correct(steps, input.outcome)), input.outcome);
    }
    case "fire": {
      const now = Math.max(w.now, w.base + input.m * MINUTE);
      return applyAll(record({ ...w, now, turn: w.turn + 1 }, input), ring({ ...w, now }, input.key));
    }
    default:
      return tap(w, input);
  }
}

/** Remember how the last text's sign-up went, so a replay tells the same story. */
export function note(w: World, outcome: Outcome): World {
  const i = w.log.findLastIndex((x) => x.t === "text");
  if (outcome === "saved" || i < 0) return w;
  return { ...w, log: w.log.map((x, j) => (j === i && x.t === "text" ? { ...x, outcome } : x)) };
}

/** Remember what a model answered to the last text, for the same reason. */
export function answered(w: World, answer: Step[]): World {
  const i = w.log.findLastIndex((x) => x.t === "text");
  return { ...w, log: w.log.map((x, j) => (j === i && x.t === "text" ? { ...x, answer } : x)) };
}

/** Things done by tapping rather than texting. They change the world without a reply. */
export function tap(w: World, input: Exclude<Input, { t: "text" } | { t: "fire" }>): World {
  const logged = record(w, input);
  switch (input.t) {
    case "forget":
      return applyStep(logged, { do: "forget", key: input.key });
    case "nudge": {
      // Cancelling the nudge that sends a message keeps the message, as a draft.
      const message = dueToSend(w, input.key);
      const cancelled = applyStep(logged, { do: "nudge-status", key: input.key, status: "cancelled" });
      return message ? applyStep(cancelled, patch(message.key, { state: "draft", sendAt: undefined })) : cancelled;
    }
    case "task": {
      const tasks = logged.tasks.map((k) => (k.key === input.key ? { ...k, done: !k.done, rev: k.rev + 1 } : k));
      return { ...logged, tasks };
    }
    case "react": {
      const messages = logged.messages.map((m) => (m.id === input.messageId ? { ...m, tapback: input.tapback ?? undefined } : m));
      return { ...logged, messages };
    }
  }
}

/** Rebuild a conversation from nothing but its inputs. Shared links depend on this. */
export function simulate(base: SimTime, inputs: Input[]): World {
  return inputs.reduce(step, createWorld(base));
}
