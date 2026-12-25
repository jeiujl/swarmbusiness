import type { SimOutcome } from "@/lib/sim/types";
import type { ContactKind, Urgency } from "@/lib/types";
import type { Language } from "./language";
import type { Rule } from "./match";
import type { ServiceArea } from "./places";
import type { Span } from "./text";

/** The same line in both languages the AI answers in. Tokens like {first} and {phone} are filled later. */
export type Say = Record<Language, string>;

export const say = (en: string, es: string): Say => ({ en, es });

/** What the work is worth, and how the number is made up when it hides something. */
export interface Worth {
  value: number;
  note?: string;
}

export type Facts = ReadonlyMap<string, Fact>;

/** One thing people get in touch about, and what happens with it. */
export interface Topic {
  id: string;
  outcome: SimOutcome;
  /** Any one of these is enough. */
  when: readonly Rule[];
  /** ...together with one of these. */
  and?: readonly Rule[];
  /** ...and none of these. */
  unless?: readonly Rule[];
  /** The request in a few plain words: "No heat". */
  need: string;
  /** The same, in the middle of a sentence: "the heat". Used in the first text to somebody who sent a form. */
  about?: Say;
  /** Why a person takes it, or why the answer is no. Said on screen. */
  reason?: string;
  /** Kept with the contact, in the same words as the rest: "Safety". */
  tag?: string;
  /** Left out: "this_week". */
  urgency?: Urgency;
  /** Somebody could get hurt. Such a message may never end in a booking. */
  danger?: true;
  /** Somebody is paged, whatever the hour. Everybody else hears back once the office is open. */
  pages?: true;
  /** How many hours it can go without a visit. If nothing opens up by then, the person on call takes it. */
  canWait?: number;
  /** Left out: a lead. */
  kind?: ContactKind;
  /** What the AI texts back when it hands over or says no. */
  reply?: Say;
  /** Said before offering a time to somebody who asked what it costs. */
  price?: Say;
  /** Finds the service by id or name. Left out: the most popular one. */
  service?: RegExp;
  /** Which kind of visit gets booked: a key of `Trade.visits`. */
  visit?: string | ((facts: Facts) => string);
  /** What to find out first: keys of `Trade.details`. The first one still unknown is asked. */
  asks?: readonly string[];
  worth?: Worth | ((facts: Facts) => Worth);
  /** Who takes over, by role. Left out: the owner. */
  person?: RegExp;
}

export interface DetailRule {
  when: Rule;
  value: string | ((groups: readonly (string | undefined)[]) => string);
  /** The answer counts against the lead. */
  ok?: false;
  /** Whoever says this can't wait for next week. */
  isUrgent?: true;
}

/** Something worth knowing before a visit. Read from the message, or asked for. */
export interface Detail {
  /** How it is filed with the lead: "Homeowner?" */
  label: string;
  /** The first rule that matches wins... */
  find: readonly DetailRule[];
  /** ...or every match counts: "Hood, left fender". */
  all?: true;
  /** How it reads behind the request, in one line: "No heat, 61° inside". Left out: not said there. */
  inShort?: (value: string) => string;
  ask?: Say;
  /** What the simulated customer says to that, and how it is written down. */
  answer?: { says: Say; noted: string; ok?: false };
}

/** Something the message said, with the words that said it. */
export interface Fact {
  /** "need", "urgency", "place", "name", "time", "language", or the key of a detail. */
  key: string;
  label: string;
  value: string;
  ok: boolean;
  isUrgent?: boolean;
  spans: readonly Span[];
}

/** One kind of visit this trade books. */
export interface Visit {
  /** What goes on the calendar: "Roof inspection". */
  title: string;
  /** Who can do it, by role, best first. Everybody who matches is considered. */
  who: RegExp;
  minutes: number;
  /** Never earlier than this many days from now. A day's notice for a laser patch test, say. */
  noticeDays?: number;
  /** "{expert} can come look {offer}. {which}", where {which} is the question that closes it. */
  offer: Say;
}

/** Everything the reader knows about one trade. */
export interface Trade {
  /** Words worth respelling when they are typed wrong. */
  vocabulary: readonly string[];
  area: ServiceArea;
  /** Most times people mention are when the crew may work or when the crash was, not when to visit. */
  storyTimes?: true;
  /** For a law firm "my neck hurts" is the job itself, not a reason to stop booking. */
  isAboutInjuries?: true;
  /** In order: the first that fits decides. */
  topics: readonly Topic[];
  /** Used when nothing fits. It asks, and lets a person know. */
  unclear: Topic;
  tooFar: Topic;
  details: Readonly<Record<string, Detail>>;
  /** How many of a topic's questions to ask before offering a time. Left out: one. */
  questions?: number;
  visits: Readonly<Record<string, Visit>>;
  /** What the AI says before its own question, once it knows what they need. */
  thanks: Say;
  /** Said to somebody who asked what it costs, unless the topic knows better. */
  price: Say;
  /** The English one is the business's own script, `scripts.ai.booking`. */
  confirmationInSpanish: string;
  /** How the AI opens a first text it writes itself. Left out: "Hi {first}, this is {agent}, the AI assistant at {business}." */
  hello?: Say;
  /** The same, said last when something else can't wait. Left out: "This is {agent}, the AI assistant at {business}." */
  signature?: Say;
}

/** When they would like somebody to come. */
export interface TimeWish {
  label: string;
  spans: readonly Span[];
  /** Weekdays that suit, 0 is Sunday. */
  weekdays?: readonly number[];
  /** Exactly this many days from now. */
  inDays?: number;
  /** Has to be done before this weekday. */
  beforeWeekday?: number;
  /** No earlier than this hour. 17.5 is 5:30 PM. */
  fromHour?: number;
  /** Over by this hour. */
  untilHour?: number;
}

export interface Understanding {
  text: string;
  language: Language;
  topic: Topic;
  outcome: SimOutcome;
  urgency: Urgency;
  /** In the order they are shown: what they need first. */
  facts: readonly Fact[];
  name?: string;
  city?: string;
  /** "Preston Rd", when they said where in town. */
  road?: string;
  wish?: TimeWish;
  asksPrice: boolean;
}
