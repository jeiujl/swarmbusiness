import type { BioInput, Span, VoiceProfile } from "../../types";
import { findAsks, instructionsIn } from "./asks";
import { findGains, findPeople } from "./people";
import { findPhrases, isInside, overlaps, tokenize, withoutOverlaps } from "./phrases";
import { isFancy, looksForeign, plainBio, splitSegments } from "./plain";
import { findNumbers, findPlaces, findProofs } from "./proof";
import { spanOf, type BioRead } from "./reading";
import { findDescribed, findFiller, findListed, findRoles, findTopics, findWork, readName, TOPIC_INDEX } from "./subject";

/** Instagram keeps 150 characters. Somebody who pastes a whole page still gets an answer, from the top of it. */
const MOST_READ = 1000;
const MOST_NAME = 120;

/** Reads a bio once, so the checks, the pencil marks and the rewrites all argue from the same facts. */
export function readBio(input: BioInput, voice?: VoiceProfile): BioRead {
  const top = input.bio.slice(0, MOST_READ);
  const name = { ...input, displayName: input.displayName.slice(0, MOST_NAME), handle: input.handle.slice(0, MOST_NAME) };
  const fancy = isFancy(top);
  const text = fancy ? top.normalize("NFKC") : top;
  const { plain, emoji, slots, contacts, hashtags } = plainBio(text);
  const tokens = tokenize(plain);
  const segments = splitSegments(text, plain);
  const listed = findListed(plain, tokens);

  const allRoles = findRoles(text, plain, tokens, listed);
  const { audience, promises } = findPeople(text, plain, tokens, segments, allRoles);
  // In "for wedding photographers" the job belongs to the reader.
  const roles = allRoles
    .filter((role) => !audience.some((item) => item.kind !== "hint" && overlaps(role, item)))
    .filter((role) => !/\b(?:seen|heard|featured|published|written up|stocked|columnist) (?:in|on|by|at|for) (?:the )?$/i.test(plain.slice(0, role.start)));
  const named = audience.filter((item) => item.kind === "named");
  const filler = findFiller(text, plain, listed).filter((item) => !isInside(item, item.kind === "stock" ? roles : [...roles, ...named]));
  const subjects = findPhrases(plain, tokens, TOPIC_INDEX);
  const personal = listed
    .filter((item) => item.group === "personal" && !isInside(item, [...filler, ...audience, ...subjects]))
    .map((item) => spanOf(text, item));

  const asks = findAsks(text, plain, tokens, segments, contacts);
  const places = findPlaces(text, plain, tokens, segments, emoji);
  const proofs = findProofs(text, plain, tokens, name.displayName).filter((item) => !isInside(item, filler));
  const credentials = proofs.filter((item) => item.kind === "credential");
  const numbers = findNumbers({ text, plain, tokens, segments, asks, personal, credentials });
  const taken = [...filler, ...audience, ...places, ...personal, ...numbers.filter((item) => item.kind !== "life"), ...credentials, ...ownName(plain, name)];
  const topics = findTopics({ text, plain, tokens, segments, hashtags, listed, roles, taken, instructions: instructionsIn(asks, plain) }, voice);

  return {
    input,
    text,
    plain,
    tokens,
    segments,
    emoji,
    slots,
    contacts,
    hashtags,
    isFancy: fancy,
    isForeign: looksForeign(tokens),
    filler,
    topics,
    roles,
    work: withoutOverlaps([...findWork(text, plain, tokens, segments, filler), ...findDescribed(text, plain)]),
    personal,
    numbers,
    proofs,
    places,
    audience,
    gains: findGains({ text, plain, tokens, segments, filler, topics, numbers, asks, promises }),
    asks,
    nameField: readName(name, voice),
  };
}

/** The creator's own name inside the bio isn't a subject. */
function ownName(plain: string, { displayName, handle }: BioInput): Span[] {
  const own = new Set(tokenize(`${displayName.split("|")[0]} ${handle.replace(/[._]/g, " ")}`).map((token) => token.low));
  return tokenize(plain).filter((token) => own.has(token.low) && /^\p{Lu}/u.test(token.text));
}
