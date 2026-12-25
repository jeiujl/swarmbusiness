import { baseFor } from "@/lib/sim/clock";
import { SCENARIOS } from "@/lib/sim/data";
import type { Input, ScenarioId } from "@/lib/sim/types";

/* Conversations for the tests to share, from a single text to a whole day of errands. */

export const base = baseFor(new Date(2026, 2, 11));

export const t = (text: string, more: { m?: number; scenario?: ScenarioId } = {}): Input => ({ t: "text", text, ...more });
export const preset = (scenario: ScenarioId): Input => t(SCENARIOS[scenario].text, { scenario });

const dinner = [preset("dinner"), t("Book it")];
const flight = [preset("flight"), t("Grab it")];
const receipt = [preset("receipt"), t("Send it")];
const parcel = [preset("package"), t("Side gate is good")];

export const STORIES: Record<string, Input[]> = {
  dinner,
  flight,
  receipt,
  parcel,
  held: [preset("dinner")],
  eight: [t("Book a table for 8 on Saturday at 7"), t("Book it")],
  briefing: [preset("briefing")],
  call: [preset("call")],
  sam: [t("Tell Sam I'm running late"), t("Send it")],
  lunch: [t("Lunch with Ana tomorrow at 1")],
  unclear: [t("Lunch with Ana tomorrow at 1"), t("asdf qwer zxcv")],
  cancelled: [t("Lunch with Ana tomorrow at 1"), t("cancel lunch")],
  mom: [t("Remind me to call Mom at 6")],
  sum: [t("20% tip on 84")],
  agenda: [t("What's on tomorrow?")],
  memory: [t("Remember I'm allergic to shellfish"), t("What do you know about me?")],
  chat: [t("lol"), t("thanks")],
  long: [t("Can you please remind me to pick up the dry cleaning, the cake for Saturday and my sister from the airport at 5pm tomorrow, and also to breathe")],
  two: [...dinner, ...flight],
  five: [...dinner, ...flight, ...receipt, ...parcel, t("Lunch with Ana tomorrow at 1")],
};
