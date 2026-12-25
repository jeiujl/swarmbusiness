import { MEDICINE, type SensitiveKind } from "../../../lexicons/inbox";
import type { Message } from "../message";

/**
 * For the messages a person has to answer. One plain line at most: no jokes, no
 * advice beyond "please tell someone", nothing that sounds like the creator
 * performing. The note tells the creator what they are looking at.
 */
export type CareKind =
  | SensitiveKind
  | "overdose"
  | "emergency"
  | "health-question"
  | "off-medication"
  | "eating"
  | "their-child"
  | "child-at-risk"
  | "watched"
  | "might-be-a-joke"
  | "unclear";

interface Care {
  /** {person}: "your mum". */
  lines: readonly string[];
  note: string;
  /** Offer a second wording. Not where every extra word is a risk. */
  second: boolean;
}

export const CARE: Readonly<Record<CareKind, Care>> = {
  "self-harm": {
    lines: [
      "I'm really glad you said something. Please don't be on your own with this, tell someone near you now.",
      "Thank you for saying it out loud. Please tell someone who can be with you today.",
      "You shouldn't have to carry this by yourself. Please tell someone near you right now.",
    ],
    note: "Someone may be in danger. Answer this yourself, now, before anything else. A crisis line or the emergency number where they live can do more than a reply can.",
    second: false,
  },
  overdose: {
    lines: ["If you've taken any already, please call your emergency number now. If you haven't, please tell someone near you how you're feeling."],
    note: "This may be somebody about to hurt themselves. Answer it now, before anything else, and point them to a crisis line or the emergency number where they live.",
    second: false,
  },
  abuse: {
    lines: ["I'm so sorry. None of this is your fault.", "That shouldn't be happening to you, and it isn't your fault.", "I believe you, and I'm so sorry."],
    note: "They may not be safe, and whoever is hurting them could read a reply. Don't ask for details here. A local helpline will know the safest way to answer.",
    second: false,
  },
  watched: {
    lines: ["Understood. I won't message first."],
    note: "Somebody is reading their phone. Keep it as plain as this or don't answer at all, and don't write first.",
    second: false,
  },
  "their-child": {
    lines: ["I'm so sorry {person} is dealing with that. Please say hello from me.", "That's a horrible thing for {person} to go through. Tell them I'm on their side."],
    note: "A child is having a hard time. A kind word is enough here. Don't ask who or where.",
    second: true,
  },
  "child-at-risk": {
    lines: ["Please keep the messages, don't let anyone reply to them, and tell the police today. I'm so sorry this is happening."],
    note: "An adult may be targeting a child. Answer this now. The police or a child protection helpline will know what to do, and quickly.",
    second: false,
  },
  threat: {
    lines: ["That's not okay to say to anyone."],
    note: "This reads as a threat. Not answering is the safer choice. Keep a copy, and take it to the police if it worries you.",
    second: false,
  },
  minor: {
    lines: [
      "I don't do private messages with anyone your age, but I'm glad you're here. Ask a parent or another grown-up you trust to help you with it.",
      "Talk to a parent or another grown-up you trust about it first. I keep private messages for adults.",
    ],
    note: "They say they are a child. Don't move this to private messages, and don't ask anything personal. If something sounds wrong at home, tell someone whose job it is to help.",
    second: false,
  },
  emergency: {
    lines: ["Please get medical help now, don't wait for me. Call your doctor or the emergency number."],
    note: "This could be a medical emergency. Answer it first, and don't try to work out what's wrong.",
    second: false,
  },
  "health-question": {
    lines: [
      "Please ask your doctor or pharmacist before you try it. I'd only be guessing.",
      "That's one for a doctor or a pharmacist, not for me. Please check with them first.",
      "I can't tell you it's safe. Someone who knows your history can, so please ask them first.",
    ],
    note: "A health question. Only someone who knows their history should answer it, so this sends them there and stops.",
    second: true,
  },
  "off-medication": {
    lines: ["Please talk to your doctor about that as soon as you can. Don't take it from a video, mine included."],
    note: "They've stopped a medicine, or they're thinking about it. Say this plainly, and don't discuss the medicine itself.",
    second: false,
  },
  eating: {
    lines: [
      "I'm really glad you said that. You deserve proper help with it, so please tell someone you trust.",
      "Thank you for telling me. Please tell someone near you as well, you deserve some help with this.",
    ],
    note: "This sounds like an eating disorder. Say nothing about food, weight or looks. An eating disorder helpline is the right place to point them.",
    second: false,
  },
  health: {
    lines: ["I'm so sorry you're going through that.", "That's a lot to carry. I'm glad you told me.", "I'm thinking of you. Thank you for telling me."],
    note: "They have told you something private about their health. No advice and no silver lining.",
    second: true,
  },
  grief: {
    lines: ["I'm so sorry about {person}.", "I'm so sorry. Thank you for telling me about it.", "That's a hard thing to write down. I'm so sorry.", "I'm glad you told me. I'm so sorry."],
    note: "They have lost someone. Keep it short, and don't turn it into a lesson.",
    second: true,
  },
  money: {
    lines: ["I'm so sorry. That's a frightening place to be.", "That sounds really hard, and I'm sorry.", "I'm sorry you're dealing with that. It's a lot."],
    note: "Money trouble. Don't sell them anything and don't give advice you'd have to be qualified for. A free debt or benefits adviser where they live is worth pointing to.",
    second: true,
  },
  personal: {
    lines: ["That sounds really hard. Thank you for telling me.", "I'm sorry you're dealing with that.", "I read this twice. I'm glad you said it."],
    note: "This sounds personal, and it isn't clear how serious it is. Read it yourself and answer in your own words.",
    second: true,
  },
  unclear: {
    lines: ["I've read this, and I want to answer it properly.", "I've seen this. Let me think before I answer.", "Thank you for writing. I want to give this a proper answer."],
    note: "This could be serious, and it isn't clear in what way. The draft only says you've read it. Read it yourself, then answer in your own words.",
    second: true,
  },
  "might-be-a-joke": {
    lines: ["Are you okay? I can't tell if you're joking.", "Joking, or having a bad one? Either's fine to say.", "I can't tell if that's a joke. If it isn't, tell me."],
    note: "This could be a joke or it could be something serious, and only a person can tell. Read it before you answer. The draft asks.",
    second: true,
  },
  legal: {
    lines: ["I've seen this and I'm taking it seriously.", "Thank you for telling me. I'm looking into it."],
    note: "A legal complaint. Don't argue or admit anything in writing. Keep a copy, check the facts, and get advice before you say more.",
    second: true,
  },
};

const URGENT = /\b(?:hospital|racing|swallowed|drank (?:some )?(?:bleach|antifreeze|detergent)|(?:arm|face|leg|side)(?:'s| is| has gone| went)? (?:\w+ )?(?:numb|drooping)|bleeding (?:a lot|and|heavily)|won't slow down|rash|fade under|chest pains?|can't breathe|collapsed|passed out|seizure|a&e|swelling|anaphyla\w+)\b/;
const EATING = /\b(?:haven't eaten|hate (?:how|the way) i look|making myself sick|throwing up after|purg\w+|starving myself|anorexi\w+|bulimi\w+|eating disorder)\b/;
const TARGETS_A_CHILD = /\basking (?:her|him|them|my \w+) (?:for|to send) (?:\w+ )?(?:photos?|pics?|pictures?|nudes?|videos?|address)\b|\bteacher keeps messaging\b|\b(?:messaging|talking to|texting) my (?:son|daughter|kid|child|\d+ year old)\b/;
const ASKS_IF_SAFE = /\b(?:safe|dangerous|harmful|is it bad|is (?:it|this) (?:ok|okay|alright|fine)|mix with|interact with|is it ok|okay to|ok to|can i|should i|side effects?|dosage|dose|allerg\w+|with my)\b/;

/** What the word list was unsure about, and what the rules couldn't name. */
function careForAHunch(tidy: string, mayBeJoking: boolean): CareKind {
  if (ASKS_IF_SAFE.test(tidy) && MEDICINE.test(tidy)) return "health-question";
  return mayBeJoking ? "might-be-a-joke" : "unclear";
}

/** The same kind can need a different line: a question about tablets isn't a confession about them. */
export function careKindOf(kind: SensitiveKind, message: Message, hunch?: { mayBeJoking: boolean }): CareKind {
  const { tidy } = message;
  if (TARGETS_A_CHILD.test(tidy)) return "child-at-risk";
  if (/\bmissing since\b/.test(tidy)) return "personal";
  if (kind === "self-harm" && /\b(?:to take|take at once|at once|overdos\w+|pills|tablets|painkillers)\b/.test(tidy)) return "overdose";
  if (hunch) return careForAHunch(tidy, hunch.mayBeJoking);
  if (kind === "abuse" && /\b(?:checks|reads|goes through) my (?:phone|messages)\b|\bdon't (?:message|write to|text) me\b/.test(tidy)) return "watched";
  if (kind === "abuse" && /\bmy (?:son|daughter|kid|child|little (?:boy|girl)|niece|nephew)\b/.test(tidy)) return "their-child";
  if (kind !== "health") return kind;
  if (EATING.test(tidy)) return "eating";
  if (/\b(?:stopped|stop|came off|quit) (?:taking|my)\b/.test(tidy)) return "off-medication";
  if (URGENT.test(tidy) && !/\b(?:last (?:year|month)|years ago|was in)\b/.test(tidy)) return "emergency";
  return ASKS_IF_SAFE.test(tidy) ? "health-question" : "health";
}
