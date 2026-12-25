import { readSpeaker } from "../../brief/speaker";
import { ANY_INVITE, INVITES, LINK_WORDS } from "../../lexicons/bio";
import { countWords, decapitalize, stop } from "../../text";
import type { VoiceProfile } from "../../types";
import { inVoice, toneOf } from "../../voice-kit";
import { beforeTheySpend, type Material } from "./material";
import { tidy } from "./pieces";
import type { AskFound, BioRead } from "./reading";

/** Something to do next. */
export interface Ask {
  text: string;
  /** "The one you're not sure about" has to follow a plural: "AI tools". */
  needsThings: boolean;
  /** Where the ask stood in the current bio, when it was already there. */
  found: AskFound | null;
}

const asAsk = (text: string, found: AskFound | null = null): Ask => ({ text: stop(text), needsThings: /\bthe (?:next )?one\b/i.test(text), found });

/* ---------------------------- The ask they have --------------------------- */

/** The verb that turns "Tickets below" into something to do. */
const VERB_FOR: readonly (readonly [RegExp, string])[] = [
  [/\b(?:call|consultation|consult|appointment|trial|chat|viewing|fitting)\b/i, "Book"],
  [/\b(?:timetable|schedule|dates|prices|price list|menu)\b/i, "See"],
  [/\bwait(?:ing)?[ -]?list\b/i, "Join"],
  [/\b(?:tickets?|tours?|tables?|bookings?|books open|booking)\b/i, "Book"],
  [/\b(?:single|song|album|ep|podcast|episodes?|mix|track)\b/i, "Listen to"],
  [/\b(?:shop|store|patterns|prints|mugs|soap|merch|collection)\b/i, "Shop"],
  [/\b(?:demo|game|app)\b/i, "Try"],
  [/\b(?:guide|plan|checklist|recipes?|e-?book|template|workbook)\b/i, "Get"],
  [/\b(?:blog|newsletter|book|article|essays?)\b/i, "Read"],
];

export const verbHint = (text: string): string | null => VERB_FOR.find(([pattern]) => pattern.test(text))?.[1] ?? null;

/** "Free 8-week plan" to "Get the free 8-week plan". Null for news, like "Shop opens Friday". */
function turnRound(ask: AskFound): string | null {
  const booking = /^booking (?:for )?((?:19|20)\d\d|\p{Lu}\p{Ll}+)\b/iu.exec(ask.text)?.[1];
  if (booking) return `Book for ${booking}`;
  const verb = verbHint(ask.promise);
  if (!verb || /\b(?:re)?opens?\b|^(?:touring|launching|shop|store)\b/i.test(ask.promise) || countWords(ask.promise) > 6) return null;
  const thing = decapitalize(ask.promise.replace(/^(?:the|my|our) /i, "").replace(/ (?:is )?out$/i, ""));
  if (/^tickets?$/i.test(thing)) return `${verb} tickets`;
  return `${verb} ${/\b(?:call|consultation|consult|appointment|trial|chat|viewing|fitting)$/i.test(thing) ? "a" : "the"} ${thing}`;
}

/** "DM to book" is clear, and so is a phone number. "DM me now" isn't. */
const saysWhy = (ask: AskFound) => ask.promise !== "" || /\bto (?:book|order|reserve)\b|\d[\d ()-]{6,}\d|@/i.test(ask.text) || (ask.way !== "message" && ask.way !== "follow");

function ownAsk(read: BioRead): Ask | null {
  const forVisitors = read.asks.filter((ask) => !ask.brandsOnly);
  const direct = forVisitors.find((ask) => ask.way !== "pointer" && ask.way !== "contact" && saysWhy(ask));
  if (direct) return asAsk(tidy(direct.text, read), direct);
  const pointer = forVisitors.find((ask) => ask.way === "pointer" && turnRound(ask) !== null);
  if (pointer) return asAsk(turnRound(pointer)!, pointer);
  const news = forVisitors.find((ask) => ask.way === "pointer" && ask.promise !== "");
  // The arrow that pointed at the link doesn't survive the tidy-up, so words do its job.
  if (news && read.input.link.trim()) return asAsk(`${stop(tidy(news.text, read))}${/\b(?:link|below)\b/i.test(news.text) ? "" : " Link below."}`, news);
  const contact = forVisitors.find((ask) => ask.way === "contact");
  if (contact) return asAsk(/^\p{L}[^@]*[: ]/u.test(contact.text) ? tidy(contact.text, read) : `${contact.text.includes("@") ? "Email" : "Call"} ${contact.text}`, contact);
  return null;
}

/* ---------------------------- Asks we can suggest -------------------------- */

function linkAsk({ input }: BioRead): Ask | null {
  const link = input.link.trim();
  if (!link) return null;
  return asAsk(LINK_WORDS.find(([pattern]) => pattern.test(link))?.[1] ?? "Get [what's behind your link]");
}

/** "DM me" for most people, "Message me" for formal ones, "Tell me" for anyone who already ends on it. */
function invite(thing: string, voice: VoiceProfile | undefined): string {
  const ending = voice ? readSpeaker(voice).ask : null;
  const tells = ending?.follows === "question" && /^tell me\b/i.test(ending.text);
  const isSent = /^a (?:photo|picture)\b/i.test(thing);
  if (tells) return `${isSent ? "Send" : "Tell"} me ${thing}`;
  return `${toneOf(voice, "casual") < 35 ? "Message" : "DM"} me ${thing}`;
}

/** Shows and tattoos cut across lanes, and each has its own thing to ask for. */
function laneForAsks(read: BioRead, lane: string | null): string {
  if (/\b(?:podcast|newsletter|magazine|zine|channel)\b/i.test(read.plain)) return "show";
  if (/\btattoo/i.test(read.plain)) return "ink";
  const work = read.work[0]?.text ?? "";
  if (/^learning\b/i.test(work)) return "";
  // Someone who makes tiny houses isn't an estate agent.
  if (/\b(?:make|making|build|building|carve|carving|fold|folding|sculpt|sculpting)\b/i.test(work) && /^(?:property|motors|home|pets|planet|travel)$/.test(lane ?? "")) return "craft";
  return lane ?? "";
}

export function askLines(read: BioRead, material: Material, voice: VoiceProfile | undefined): Ask[] {
  const own = ownAsk(read);
  if (own) return [own];
  // They've set up a page for it, so that's where people should go.
  const link = linkAsk(read);
  if (link && !link.text.includes("[")) return [link];
  const theirs = INVITES[laneForAsks(read, material.lane)] ?? [];
  const usable = theirs.filter((thing) => material.count !== null || !/\bthe (?:next )?one\b/i.test(thing));
  const [first, ...rest] = (usable.length >= 3 ? theirs : [...theirs, ...ANY_INVITE]).map((thing) => asAsk(inVoice(invite(thing, voice), voice)));
  const spend = material.count ? beforeTheySpend(material.count) : null;
  const follow = spend?.rest.includes("them") ? [asAsk(`Follow before you ${spend.verb}${spend.rest.replace("them", "the next one")}`)] : [];
  const isLinkFirst = link !== null && read.asks.some((ask) => ask.way === "pointer" || ask.way === "link");
  return [...(isLinkFirst ? [link] : []), first!, ...follow, ...rest, ...(link && !isLinkFirst ? [link] : [])];
}

/** For a bio with ten characters left and nothing worth cutting. */
export const SHORTEST_ASK = asAsk("Ask away");
