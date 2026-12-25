import { BIO_MAX_CHARS, BIO_RUBRIC } from "../../rubrics";
import { countChars, countWords, plural, sum } from "../../text";
import type { BioInput, Score, VoiceProfile } from "../../types";
import { isAbout, mainLane, ownTopics, strays } from "./lanes";
import { isInside, overlaps } from "./phrases";
import { readBio } from "./read";
import type { BioRead, Found } from "./reading";
import { listOf, quote, tally, type Grade } from "./tally";

/** People decide in one glance, so the job has to be said this early. */
const GLANCE = 60;

/** Lanes where the subject is a thing you can take home. */
const GOODS = new Set(["food", "baking", "drinks", "ceramics", "craft", "fashion", "garden", "art", "music", "books"]);

const first = <T extends { kind: string }>(items: readonly T[], kind: T["kind"]): T | undefined => items.find((item) => item.kind === kind);

/* ---------------------------- Clarity ------------------------------------- */

interface Answer extends Found, Grade {}

/** Everything that answers "what do you do?", with how well it answers. */
function answers(read: BioRead): Answer[] {
  const topics = ownTopics(read).filter((topic) => !isInside(topic, read.filler));
  const from = (items: readonly Found[], earned: number, note: (quoted: string) => string): Answer[] =>
    items.map((item) => ({ ...item, earned, note: note(quote(item.text)) }));
  const listed = topics.filter((item) => item.kind === "listed");
  // "Sourdough, buns and proper coffee": a list of goods is what's on the counter.
  const counters = read.segments.filter((segment) => listed.filter((item) => GOODS.has(item.lane) && overlaps(item, segment)).length >= 2 && !isInside(segment, [...read.asks, ...read.filler]));
  const likings = read.filler.filter((item) => item.kind === "liking" && isAbout(read, item, mainLane(read)));
  return [
    ...from(read.roles, 6, (text) => `${text} says it straight away.`),
    ...from(read.work, 6, (text) => `${text} tells me what you do.`),
    ...from(read.numbers.filter((item) => item.kind === "done" && saysTheWork(read, item)), 6, (text) => `${text} says what you do, and how much of it.`),
    ...from(read.gains.filter((item) => item.kind === "clear"), 5, (text) => `${text} gives a good idea of the work.`),
    ...from(read.gains.filter((item) => item.kind === "offer"), 5, (text) => `${text} shows what you make.`),
    ...from(counters, 5, (text) => `${text} shows what you make.`),
    ...from(listed.filter((item) => isWholeThing(read, item)), 5, (text) => `${text} says what it's about. Say what you do with it.`),
    ...from(listed.filter((item) => !item.isLabel), 4, (text) => `${text} gives the subject. Say what you do with it.`),
    ...from(topics.filter((item) => item.kind === "rare" && !item.isLabel), 3, (text) => `${text} is a clue. Say what you do with it.`),
    ...from(listed.filter((item) => item.isLabel), 2, (text) => `${text} is a label. Say what you do with it.`),
    ...from(likings, 2, (text) => `${text} says you like it. What do you do with it?`),
    ...from(read.filler.filter((item) => item.kind === "generic"), 2, (text) => `${text} is true of half of Instagram. Which kind?`),
  ].sort((a, b) => b.earned - a.earned || a.start - b.start);
}

/** "41 AI tools tested", "400 dogs trained": a count that names the subject and what was done to it. */
const saysTheWork = (read: BioRead, done: Found) =>
  read.topics.some((topic) => topic.kind === "listed" && overlaps(topic, done)) && read.proofs.some((proof) => proof.kind === "work" && overlaps(proof, done));

/** "Fine line tattoos in Glasgow", "Balcony gardening for beginners": the subject with a place or a person, so it reads as the job. */
function isWholeThing(read: BioRead, item: Found): boolean {
  const segment = read.segments.find((part) => overlaps(part, item));
  if (!segment || isInside(item, read.numbers)) return false;
  const front = read.plain.slice(segment.start, item.start).trim();
  const isTied = [...read.places, ...read.audience.filter((group) => group.kind === "named")].some((found) => overlaps(found, segment));
  return isTied && countWords(front) <= 3 && !/\b(?:i|we|my|the|a|at|in|for|of)$/i.test(front);
}

function saysWhat(read: BioRead): Grade {
  const opening = read.segments[0]?.text ?? read.text;
  if (read.isForeign) return { earned: 3, note: `These checks only read English, so ${quote(opening)} is a guess. Take this score lightly.` };
  const all = answers(read);
  const early = all.find((item) => item.start < GLANCE && item.end <= GLANCE + 12);
  const late = all.find((item) => item.earned >= 4 && item.earned > (early?.earned ?? 0));
  if (early && early.earned >= 4) return early;
  const named = read.nameField[0];
  if (named) return { earned: 4, note: `Your name field says ${quote(named.text)}. The bio itself doesn't yet.` };
  if (late) {
    const place = countChars(read.text.slice(0, late.start));
    return { earned: 3, note: `You do say it, ${place} characters in: ${quote(late.text)}. Most people have moved on by then.` };
  }
  return early ?? { earned: 0, note: `You open with ${quote(opening)}. A stranger still couldn't say what you do.` };
}

function fits(read: BioRead): Grade {
  const chars = countChars(read.input.bio.trim());
  const over = chars - BIO_MAX_CHARS;
  if (over > 0) return { earned: 0, note: `${chars} characters. Instagram stops at ${BIO_MAX_CHARS}, so the last ${over} won't fit.` };
  if (chars < 25) return { earned: 2, note: `It fits, and leaves ${-over} characters empty. There's room to say more.` };
  return { earned: 5, note: `${chars} of ${BIO_MAX_CHARS} characters.` };
}

function noFiller(read: BioRead): Grade {
  if (read.tokens.length < 3 && read.roles.length === 0) return { earned: 0, note: `${quote(read.text)} is too short to be about anything yet.` };
  const phrases = read.filler.map((item) => item.text);
  if (phrases.length === 0) return { earned: 5, note: "Nothing to cut. Every phrase tells a visitor something." };
  const earned = [3, 1, 0][Math.min(phrases.length, 3) - 1]!;
  return { earned, note: `${listOf(phrases.slice(0, 3).map((text) => quote(text, 34)))} could sit in anyone's bio.` };
}

interface Clutter {
  cost: number;
  note: string;
}

/** Everything that slows the eye down, worst first. */
function clutter({ plain, input, emoji, hashtags, isFancy }: BioRead): Clutter[] {
  const found: Clutter[] = [];
  const lines = plain.split("\n");
  if (emoji.length >= 5) found.push({ cost: 4, note: `${emoji.length} emoji. The words have to fight their way out, and screen readers say every one.` });
  else if (emoji.length >= 3) found.push({ cost: 2, note: `${emoji.length} emoji. Keep one, if any: screen readers say every one out loud.` });

  if (lines.some((line) => (line.match(/[|\u2022\u00B7]|\/\/| \/ /g) ?? []).length >= 3)) {
    found.push({ cost: 1, note: "Four or more things share one line. Give each its own." });
  }
  const longest = Math.max(...lines.map((line) => countChars(line.trim())));
  if (longest > 100 && lines.length === 1) found.push({ cost: 1, note: `${longest} characters with no line break. Two breaks would help.` });

  const letters = plain.match(/\p{L}/gu)?.length ?? 0;
  const capitals = plain.match(/\p{Lu}/gu)?.length ?? 0;
  if (letters >= 12 && capitals / letters > 0.6) found.push({ cost: 2, note: "Capitals all the way through read as shouting." });
  if (isFancy) found.push({ cost: 3, note: `Screen readers can't read letters like ${quote(input.bio, 12)} out loud. Type them plainly.` });
  if (hashtags.length >= 3) found.push({ cost: 2, note: `${hashtags.length} hashtags. In a bio they only add noise.` });
  return found.sort((a, b) => b.cost - a.cost);
}

function scannable(read: BioRead): Grade {
  if (read.tokens.length === 0) return { earned: 0, note: "There are no words here for the eye to land on." };
  const found = clutter(read);
  if (found.length === 0) return { earned: 4, note: "Easy to take in at a glance." };
  return { earned: Math.max(0, 4 - sum(found.map((item) => item.cost))), note: found.slice(0, 2).map((item) => item.note).join(" ") };
}

/* ---------------------------- Niche --------------------------------------- */

function topic(read: BioRead): Grade {
  const clear = ownTopics(read).filter((item) => !isInside(item, read.filler));
  const main = mainLane(read);
  const listed = clear.filter((item) => item.kind === "listed" && (item.lane === main || item.lane === "own"));
  const best = read.roles[0] ?? listed.find((item) => !item.isLabel);
  if (best) return { earned: 8, note: `${quote(best.text)}. That's a subject.` };
  const label = listed[0];
  if (label && strays(read).length >= 2) return { earned: 5, note: `${quote(label.text)} is one label of several. Which one is the account about?` };
  if (label) return { earned: isInside(label, read.hashtags) ? 4 : 6, note: `${quote(label.text)} is a subject. A sentence would do more with it than a label.` };
  const liked = read.topics.find((item) => item.kind === "listed" && isInside(item, read.filler));
  if (liked) return { earned: 6, note: `${quote(liked.text)} is a subject, even if it only turns up as a liking.` };
  const rare = clear.find((item) => item.kind === "rare");
  if (rare) return { earned: 5, note: `${quote(rare.text)} is the nearest thing to a subject here.` };
  const named = read.nameField[0];
  if (named) return { earned: 5, note: `Only your name field says ${quote(named.text)}. Say it in the bio as well.` };
  const broad = clear[0];
  if (broad) return { earned: 4, note: `${quote(broad.text)} covers nearly everything, so it tells people nearly nothing.` };
  return { earned: 0, note: "No subject yet. Name the thing people would come to you for." };
}

interface Narrowing extends Found {
  /** Enough on its own: a group of people, or a job with its own kind. */
  isStrong: boolean;
}

/** Ways a bio can say "not just any one of these", one per kind of detail. */
function narrowings(read: BioRead): Narrowing[] {
  const hasPair = (item: Found) => read.topics.filter((found) => overlaps(found, item)).length >= 2;
  const isCompound = (item: Found) => /[ -]/.test(item.text) && !isInside(item, read.filler);
  const as = (isStrong: boolean, item: Found | undefined): Narrowing[] => (item ? [{ ...item, isStrong }] : []);
  const found = [
    ...as(true, first(read.audience, "named")),
    ...as(true, read.roles.find((role) => role.narrowed)),
    ...as(true, read.work.find(hasPair)),
    ...as(false, read.places[0]),
    ...as(false, first(read.audience, "big")),
    ...as(false, read.numbers.find((item) => item.kind === "life" && read.topics.some((found) => overlaps(found, item)))),
    ...as(false, first(read.gains, "clear")),
    ...as(false, ownTopics(read).find((item) => item.kind === "listed" && !item.isLabel && isCompound(item))),
  ];
  return found.filter((item, at) => !found.slice(0, at).some((other) => overlaps(other, item)));
}

function narrowed(read: BioRead): Grade {
  if (mainLane(read) === null) return { earned: 0, note: "There's no subject to narrow yet." };
  const [one, two] = narrowings(read);
  if (one && two) return { earned: 7, note: `${quote(one.text)} and ${quote(two.text)} make it yours.` };
  if (one?.isStrong) return { earned: 7, note: `${quote(one.text)} makes it yours.` };
  if (one) return { earned: 4, note: `${quote(one.text)} helps. One more detail and nobody else could use this bio.` };
  const topics = ownTopics(read);
  const subject = read.roles[0] ?? first(topics, "listed") ?? topics[0];
  return { earned: 0, note: `${quote(subject?.text ?? read.text)} covers a lot of ground. Which part of it is yours?` };
}

function oneLane(read: BioRead): Grade {
  if (mainLane(read) === null) return { earned: 0, note: "Hard to stay in one lane before there is one." };
  const away = strays(read);
  if (away.length === 0) return { earned: 5, note: "One subject, start to finish." };
  const named = listOf(away.slice(0, 3).map((item) => quote(item.text, 30)));
  return { earned: [3, 1, 0][Math.min(away.length, 3) - 1]!, note: `${named} ${away.length === 1 ? "pulls" : "pull"} away from it.` };
}

/* ---------------------------- Proof --------------------------------------- */

function number(read: BioRead): Grade {
  const done = first(read.numbers, "done");
  if (done && read.isForeign) return { earned: 5, note: `There's a number in ${quote(done.text)}. These checks only read English, so they can't tell what it counts.` };
  if (done) return { earned: 10, note: `${quote(done.text)} is a real number about real work.` };
  const made = first(read.numbers, "made");
  if (made) return { earned: 8, note: `${quote(made.text)} puts a number on something real. How many you've made would settle it.` };
  const streak = first(read.proofs, "streak");
  if (streak) return { earned: 5, note: `${quote(streak.text)} says how long, and that counts. How many would count for more.` };
  const life = first(read.numbers, "life");
  if (life) return { earned: 4, note: `${quote(life.text)} is true and human. A number about the work would do more.` };
  const promise = first(read.numbers, "promise");
  if (promise) return { earned: 4, note: `${quote(promise.text)} tells people what to expect. Add a number about work you've already done.` };
  const loose = first(read.numbers, "loose");
  if (loose) return { earned: 2, note: `${quote(loose.text)} of what? Attach it to something.` };
  return { earned: 0, note: "No numbers. How many, how long, how often? One is enough." };
}

const OUTCOME = /\b(?:saved|claimed|raised|won|sold|lost|earned|paid off|finished|zero|sub-\d|record)\b/i;

const TRACK_RECORD =
  /\b(?:years?|since|so far|to date|this year|last year|day|days|clients?|customers?|patients?|students?|pupils|tested|reviewed|trained|taught|coached|built|made|published|shipped|restored|repaired|delivered|served|helped|treated|rescued|rehomed|photographed|filmed|baked|weddings|episodes|patterns|recipes|books|dogs)\b/i;

function result(read: BioRead): Grade {
  const credential = first(read.proofs, "credential");
  if (credential) return { earned: 6, note: `${quote(credential.text)} is something you earned.` };
  const streak = first(read.proofs, "streak");
  if (streak) return { earned: 6, note: `${quote(streak.text)} is a result.` };
  const done = first(read.numbers, "done");
  if (done && OUTCOME.test(done.text)) return { earned: 6, note: `${quote(done.text)} is a result.` };
  if (done && TRACK_RECORD.test(done.text)) return { earned: 4, note: `${quote(done.text)} is a track record. What came of it would be stronger still.` };
  const made = first(read.numbers, "made");
  if (made) return { earned: 4, note: `${quote(made.text)} is something you've done. Say how it went.` };
  const work = first(read.proofs, "work");
  if (work) return { earned: 3, note: `${quote(work.text)} is a start. How many, or how did it go?` };
  const praise = first(read.proofs, "praise");
  if (praise) return { earned: 2, note: `${quote(praise.text)} according to whom? Name the award or the result.` };
  return { earned: 0, note: "Nothing yet that shows you've done this before." };
}

/** "This year" or "since 2019" turns a count into something you could hold them to. */
const isDated = (text: string) => /\b(?:this|last) (?:year|month|season)\b|\bsince\b|\b(?:19|20)\d\d\b/i.test(text);

function checkable(read: BioRead): Grade {
  const link = read.input.link.trim();
  if (link) return { earned: 4, note: `${quote(link)} gives people somewhere to look for themselves.` };
  const contact = read.contacts[0];
  if (contact) return { earned: 4, note: `${quote(contact.text)} is there for anyone to look up.` };
  const address = read.places.find((item) => /\d/.test(item.text));
  if (address) return { earned: 4, note: `${quote(address.text)}: anyone can walk in and see.` };
  const named = read.proofs.find((item) => item.kind === "credential" && item.start >= 0 && /\p{Lu}/u.test(item.text));
  if (named) return { earned: 3, note: `Someone could look up ${quote(named.text)}.` };
  const done = first(read.numbers, "done");
  if (done) return { earned: isDated(done.text) ? 3 : 2, note: `${quote(done.text)} could be counted on your page. A link would settle it.` };
  const shown = first(read.proofs, "streak") ?? first(read.numbers, "made");
  if (shown) return { earned: 2, note: `${quote(shown.text)} is something your posts could show. A link would settle it.` };
  const place = read.places[0];
  if (place) return { earned: 2, note: `${quote(place.text)} is a start. A link or an address would settle it.` };
  return { earned: 0, note: "Nothing to look up: no link, no place, no name." };
}

/* ---------------------------- Audience ------------------------------------ */

function who(read: BioRead): Grade {
  const named = first(read.audience, "named");
  if (named) return { earned: 9, note: `${quote(named.text)}. They'll know it's them.` };
  const big = first(read.audience, "big");
  if (big) return { earned: 5, note: `${quote(big.text)} is a lot of people. Which of them, and when?` };
  const hint = first(read.audience, "hint");
  if (hint) return { earned: 6, note: `${quote(hint.text)} hints at who it's for. Say it outright.` };
  const place = read.places[0];
  if (place) return { earned: 4, note: `${quote(place.text)} speaks to people nearby. Which of them?` };
  const you = first(read.audience, "you");
  if (you) return { earned: 3, note: `${quote(you.text)} is everybody. Which "you" do you mean?` };
  const wide = first(read.audience, "wide");
  if (wide) return { earned: 2, note: `${quote(wide.text)} is too many people for anyone to feel spoken to.` };
  return { earned: 0, note: "It doesn't say who it's for." };
}

function gets(read: BioRead): Grade {
  const clear = first(read.gains, "clear");
  if (clear) return { earned: 6, note: `${quote(clear.text)} is something a visitor could want.` };
  const offer = first(read.gains, "offer");
  if (offer) return { earned: 4, note: `${quote(offer.text)}. Good. Say what it does for them.` };
  const goods = ownTopics(read).filter((item) => item.kind === "listed" && !item.isLabel && GOODS.has(item.lane) && !isInside(item, [...read.filler, ...read.asks]));
  const isShop = read.asks.some((ask) => ask.way === "link" || ask.way === "visit") || read.places.some((item) => /\d/.test(item.text));
  if (goods.length >= 2 || (goods.length === 1 && isShop)) {
    return { earned: 4, note: `${listOf(goods.slice(0, 2).map((item) => quote(item.text)))}: people can see what they'd be getting.` };
  }
  const outcome = read.numbers.find((item) => item.kind === "done" && OUTCOME.test(item.text));
  if (outcome) return { earned: 4, note: `${quote(outcome.text)} shows what's possible. Say it to them, not about you.` };
  const giving = read.work.find((item) => /\b(?:explain|show|teach|share|break|compare|review|test|rate|rank|help|check|unpack|debunk|answer)/i.test(item.text));
  if (giving) return { earned: 3, note: `${quote(giving.text)} hints at what they'd get. Say it outright.` };
  const meant = ownTopics(read).find((item) => item.kind === "listed" && isWholeThing(read, item) && read.audience.some((group) => group.kind === "named" && item.end < group.start));
  const vague = first(read.gains, "vague");
  if (meant && !vague) return { earned: 3, note: `${quote(meant.text)} hints at what they'd get. Say what they'll be able to do.` };
  if (vague) return { earned: 2, note: `${quote(vague.text)} is hard to picture. What changes for them on Monday?` };
  return { earned: 0, note: "It doesn't say what a follower gets out of it." };
}

/* ---------------------------- Call to action ------------------------------ */

function verb(read: BioRead): Grade {
  const forVisitors = read.asks.filter((ask) => !ask.brandsOnly);
  const clear = forVisitors.find((ask) => ask.way !== "pointer" && ask.way !== "contact");
  if (clear) return { earned: 7, note: `${quote(clear.text)} is easy to act on.` };
  const pointer = forVisitors[0];
  if (pointer) return { earned: 4, note: `${quote(pointer.text)} points the way. Start it with a verb.` };
  const brands = read.asks[0];
  if (brands) return { earned: 3, note: `${quote(brands.text)} talks to brands. A new follower has nothing to do.` };
  if (read.input.link.trim()) return { earned: 0, note: "You have a link and nothing that sends anyone to it." };
  return { earned: 0, note: "It never says what to do next." };
}

/** Asks where the object goes without saying: you know what a baker means by "order". */
const PLAIN_ASK = /^(?:book|shop|order|pre-?order|listen|watch|stream|read|visit|come|call)\b|\bto (?:book|order|reserve)\b/i;

/** Things you book, with nothing yet about why you'd want one. */
const JUST_A_MEETING = /^(?:an? |your |the )?(?:discovery |consultation |quick |strategy |intro )?(?:call|appointment|session|consultation|chat|slot|meeting|consult|fitting)$/i;

function benefit(read: BioRead): Grade {
  const promised = read.asks.map((ask) => ask.promise).filter(Boolean);
  const full = promised.find((text) => countWords(text) > 1 && !JUST_A_MEETING.test(text));
  if (full) return { earned: 5, note: `${quote(full)} is a reason to do it.` };
  const short = promised[0];
  if (short) return { earned: 3, note: `${quote(short)} is clear. A word more on why they'd want it would help.` };
  const plain = read.asks.find((ask) => !ask.brandsOnly && PLAIN_ASK.test(ask.text));
  if (plain) return { earned: 2, note: `${quote(plain.text)} makes sense. Naming what they get makes it stronger.` };
  const ask = read.asks[0];
  if (ask) return { earned: 0, note: `${quote(ask.text)} doesn't say what's in it for them.` };
  return { earned: 0, note: "No ask, so nothing to look forward to." };
}

function single(read: BioRead): Grade {
  const { asks } = read;
  if (asks.length === 0) return { earned: 0, note: "There's no ask yet. One is plenty." };
  if (asks.length > 2) return { earned: 0, note: `${plural(asks.length, "ask")}. Pick the one that matters.` };
  const needsLink = asks.find((ask) => ask.way === "link" || ask.way === "pointer");
  if (needsLink && !read.input.link.trim() && read.contacts.length === 0) {
    return { earned: 0, note: `${quote(needsLink.text)} points at a link, and your link field is empty.` };
  }
  if (asks.length === 2) return { earned: 1, note: `Two asks: ${quote(asks[0]!.text, 28)} and ${quote(asks[1]!.text, 28)}. Pick one.` };
  return { earned: 3, note: "One ask, and it goes somewhere." };
}

/* ---------------------------- Keywords ------------------------------------ */

/** "Sleep advice" and "skincare tips" are what people type, so the word after the subject counts too. */
const SEARCH_TAIL = /^ (?:advice|help|tips|recipes|classes|lessons|reviews|coaching|training|ideas|patterns|kits?|repairs?|tutorials|plans?|support|guides?)\b/i;

const asSearched = (read: BioRead, item: Found) => item.text + (SEARCH_TAIL.exec(read.plain.slice(item.end))?.[0] ?? "");

function terms(read: BioRead): Grade {
  if (read.isFancy) return { earned: 0, note: "Search can't read these letters. Typed plainly, the same words would count." };
  const away = strays(read);
  const searched = [...read.roles, ...read.topics.filter((item) => item.kind === "listed"), ...read.places]
    .filter((item) => !isInside(item, away) && !isInside(item, read.hashtags))
    .map((item) => asSearched(read, item));
  const low = searched.map((text) => text.toLowerCase());
  const useful = searched.filter((_, at) => low.indexOf(low[at]!) === at && !low.some((other) => other !== low[at] && other.includes(low[at]!)));
  const depth = sum(useful.map((text) => Math.min(countWords(text), 2)));
  if (depth >= 2) return { earned: 6, note: `People search for ${listOf(useful.slice(0, 2).map((text) => quote(text)))}.` };
  if (depth === 1) return { earned: 4, note: `${quote(useful[0]!)} is the only word here anyone would search for.` };
  const tag = read.hashtags[0];
  if (tag) return { earned: 2, note: `${quote(tag.text)} as a plain word would do more. Search reads the words, not the tags.` };
  const rare = first(read.topics, "rare");
  if (rare) return { earned: 2, note: `${quote(rare.text)} might be searched for. Add the plainer word for it too.` };
  return { earned: 0, note: "None of these words would bring someone here from search." };
}

function nameField(read: BioRead): Grade {
  const name = read.input.displayName.trim();
  const found = read.nameField[0];
  if (found) return { earned: 4, note: `${quote(found.text)} is in your name field, where Instagram search looks.` };
  if (!name) return { earned: 0, note: "The name field is empty. Instagram searches it, so put your subject there." };
  return { earned: 0, note: `Your name field only says ${quote(name)}. Search looks there, so add your subject.` };
}

/* ---------------------------- Every check --------------------------------- */

const CHECKS: Readonly<Record<string, (read: BioRead) => Grade>> = {
  "clarity.says-what": saysWhat,
  "clarity.fits": fits,
  "clarity.no-filler": noFiller,
  "clarity.scannable": scannable,
  "niche.topic": topic,
  "niche.narrowed": narrowed,
  "niche.one-lane": oneLane,
  "proof.number": number,
  "proof.result": result,
  "proof.checkable": checkable,
  "audience.who": who,
  "audience.gets": gets,
  "cta.verb": verb,
  "cta.benefit": benefit,
  "cta.single": single,
  "keywords.terms": terms,
  "keywords.name-field": nameField,
};

/** What an empty bio needs, in the order a person would write it. */
const EMPTY_NOTES: Readonly<Record<string, string>> = {
  "clarity.says-what": "Start with what you do, the way you'd say it to someone at a party.",
  "clarity.fits": `You have ${BIO_MAX_CHARS} characters. That's about two sentences.`,
  "clarity.no-filler": "Nothing here yet, so nothing to cut.",
  "clarity.scannable": "Two or three short lines read best.",
  "niche.topic": "Name the one thing people would come to you for.",
  "niche.narrowed": "Then say which part of it is yours: a place, a method, a kind of person.",
  "niche.one-lane": "Stick to that one subject.",
  "proof.number": "Add one number about work you've done: how many, how long, how often.",
  "proof.result": "A result or a qualification goes here, if you have one.",
  "proof.checkable": "A link, a place or a name lets people see for themselves.",
  "audience.who": "Say who it's for, narrowly enough that they recognise themselves.",
  "audience.gets": "Say what they'll get from following you.",
  "cta.verb": "End on one thing to do: message, book, read, listen.",
  "cta.benefit": "Say what they get for doing it.",
  "cta.single": "One ask is plenty.",
  "keywords.terms": "Use the plain words people would type into search.",
  "keywords.name-field": "Put your subject next to your name. Instagram searches that field.",
};

/** Nothing a visitor could read: blank, only emoji, or only gaps still to fill. */
const isBlank = (read: BioRead) => read.tokens.length === 0 && read.contacts.length === 0;

export function scoreReading(read: BioRead): Score {
  if (isBlank(read)) return tally(BIO_RUBRIC, Object.fromEntries(Object.entries(EMPTY_NOTES).map(([id, note]) => [id, { earned: 0, note }])));
  return tally(BIO_RUBRIC, Object.fromEntries(Object.entries(CHECKS).map(([id, check]) => [id, check(read)])));
}

/** Scores a bio out of 100. The voice profile only adds words that count as this creator's subject. */
export function scoreBio(bio: BioInput, voice?: VoiceProfile): Score {
  return scoreReading(readBio(bio, voice));
}
