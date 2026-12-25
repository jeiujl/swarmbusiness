import { hasFact } from "../hollow";
import { likeCase } from "../match";
import { spanAt } from "../read";
import { swap, type Edit } from "../tell";
import { END_OF_THOUGHT, before, look, opensSentence, shape, swapAll } from "./shape";

/** "Better", with no word on what gets better or how. */

const LIFT_OR_GAME = /\b(?:lifts?|elevators?|escalators?|stairs?|ramp|car park|parking|floors?|platform|boss|characters?|xp|multi-stor\w+)\b/i;
const NEXT = "to (?:the|a whole new|another|a new|whole new|new) (?:next )?(?:levels?|heights)(?: of [\\w' -]{3,30}(?=[,.!?\\n]))?";
const VERB_FORMS: Readonly<Record<string, 0 | 1 | 2 | 3>> = Object.fromEntries(
  ["take takes taking took", "bring brings bringing brought", "elevate elevates elevating elevated", "raise raises raising raised", "lift lifts lifting lifted", "push pushes pushing pushed", "grow grows growing grew", "propel propels propelling propelled"].flatMap((forms) =>
    forms.split(" ").map((form, index) => [form, index as 0 | 1 | 2 | 3]),
  ),
);
const IMPROVE = ["improve", "improves", "improving", "improved"];
const MAKE_BETTER = ["make", "makes", "making", "made"];
const GET_BETTER = ["get better", "gets better", "getting better", "got better"];

export const nextLevel = shape(
  look("next-level", "hype", "strong", "Which level? Say what better looks like."),
  `\\b(taken|${Object.keys(VERB_FORMS).join("|")}) ((?:[\\w'&-]+ ){1,5}?)${NEXT}`,
  (match, reading, kind) => {
    const sentence = spanAt(reading.sentences, match.index);
    if (sentence && LIFT_OR_GAME.test(reading.flat.slice(sentence.start, sentence.end))) return null;
    const form = VERB_FORMS[match[1]!.toLowerCase()] ?? 3;
    const object = match[2]!.trim();
    if (/^(?:things|stuff|everything)$/i.test(object)) return swapAll(match, reading, kind, GET_BETTER[form]!);
    if (/^(?:it|this|that|them|you|us|me|him|her)$/i.test(object)) return swapAll(match, reading, kind, `${MAKE_BETTER[form]} ${object.toLowerCase()} better`);
    const verbEnd = match.index + match[1]!.length;
    const tail = verbEnd + 1 + match[2]!.trimEnd().length;
    const end = match.index + match[0].length;
    return {
      ...kind,
      start: match.index,
      end,
      edits: [
        { start: match.index, end: verbEnd, text: likeCase(match[1]!, IMPROVE[form]!) },
        { start: tail, end, text: "" },
      ],
      vague: true,
    };
  },
);

export const newHeights = shape(
  look("new-heights", "hype", "strong", "Which level? Say what better looks like."),
  `\\b(reach|reaches|reaching|reached|soar|soaring) (?:to )?(?:new|greater|unprecedented) (?:heights|levels)\\b`,
  (match, reading, kind) => swapAll(match, reading, kind, /ing$/i.test(match[1]!) ? "growing" : /ed$/i.test(match[1]!) ? "grew" : /es$/i.test(match[1]!) ? "grows" : "grow"),
);

export const potential = shape(
  look("help-unlock-potential", "buzzword", "strong", "Nobody can picture their potential, locked or not."),
  `\\b(?:help|helps|helping|helped) (?:[\\w'-]+ ){1,4}?(?:to )?(?:unlock|unleash|reach|fulfil|fulfill|achieve|realise|realize|maximise|maximize|discover) (?:your|their|its|our|his|her) (?:full |true |hidden |inner |creative )*potential\\b`,
  (match, reading, kind) => {
    const end = match.index + match[0].length;
    const goesOn = /^ (?:as|at|in) /i.test(reading.flat.slice(end, end + 5));
    const cutAt = match.index + match[0].search(/ (?:to )?(?:unlock|unleash|reach|fulfil|achieve|reali[sz]e|maximi[sz]e|discover)/i);
    return { ...kind, start: match.index, end, edits: [{ start: cutAt, end, text: goesOn ? " get better" : "" }] };
  },
);

export const upYourGame = shape(
  look("up-your-game", "hype", "strong", "It isn't a game, and nobody says who's winning."),
  `\\b(elevat|transform|supercharg|level(?:l)?(?= |ing)|up(?= ))(e|es|ed|ing|s|)(?: up)? (?:your|my|our|their) ((?:[\\w'&-]+ ){1,3})game\\b`,
  (match, reading, kind) => {
    const form = /ing/i.test(match[2]!) ? 2 : /ed/i.test(match[2]!) ? 3 : /s$/i.test(match[2]!) ? 1 : 0;
    return swapAll(match, reading, kind, `${GET_BETTER[form]} at ${match[3]!.trim()}`);
  },
);

const TURN = { transform: "turn", transforms: "turns", transforming: "turning", transformed: "turned" } as const;
const CHANGE = { transform: "change", transforms: "changes", transforming: "changing", transformed: "changed" } as const;
export const transform = shape(
  look("transform", "hype", "strong", "A before and after with neither shown."),
  `\\b(transform|transforms|transforming|transformed) (your|their|our|the way|lives|businesses|how) ?`,
  (match, reading, kind) => {
    const verb = match[1]!.toLowerCase() as keyof typeof TURN;
    const end = match.index + match[0].trimEnd().length;
    const rest = reading.flat.slice(end, end + 80);
    const becomes = /^[^.!?,\n]* into\b/i.test(rest);
    const to = becomes ? TURN[verb] : CHANGE[verb];
    const word = match[2]!.toLowerCase() === "the way" ? "how" : match[2]!.toLowerCase();
    return swap(kind, match.index, end, likeCase(match[1]!, `${to} ${word}`), { vague: !becomes });
  },
);

export const sayGoodbye = shape(
  look("say-goodbye", "hype", "strong", "An advert's idea of a benefit."),
  `\\b(?:so )?say (?:goodbye|good-bye|so long|farewell) to (${END_OF_THOUGHT}{2,60}?)(?:,? (?:and|and say) (?:hello|hi) to (${END_OF_THOUGHT}{2,80}))?(?=[.!?\\n]|, | \\u2014|$)`,
  (match, reading, kind) => {
    if (!opensSentence(reading, match.index)) return null;
    const lost = match[1]!;
    const lostAt = match.index + match[0].indexOf(lost, 8);
    const end = match.index + match[0].length;
    const edits: Edit[] = [{ start: match.index, end: lostAt, text: likeCase(match[0].slice(0, 6), "no more ") }];
    const gained = match[2];
    if (gained) {
      const gainedAt = end - gained.length;
      const keeps = hasFact(reading, { start: gainedAt, end });
      edits.push(keeps ? { start: lostAt + lost.length, end: gainedAt, text: ", and " } : { start: lostAt + lost.length, end, text: "" });
    }
    return { ...kind, start: match.index, end, edits };
  },
);

export const sayHello = shape(
  look("say-hello", "hype", "strong", "An advert's idea of an introduction."),
  `\\b(?:so )?say (?:hello|hi) to (your (?:new )?(?:favou?rite|go-to|secret weapon|best|dream)\\b)?`,
  (match, reading, kind) => {
    if (!opensSentence(reading, match.index)) return null;
    return match[1]
      ? swapAll(match, reading, kind, null, { dropsSentence: "always" })
      : swap(kind, match.index, match.index + match[0].trimEnd().length, likeCase(match[0].slice(0, 4), "meet"));
  },
);

export const missOpportunity = shape(
  look("miss-opportunity", "sign-off", "mild", "It worries people about nothing in particular."),
  `\\b(?:so )?(?:don't|do not|you won't want to|you don't want to) miss (?:out on )?(?:this|these|your|our|the) (?:[\\w-]+ ){0,3}(?:opportunity|opportunities|chance)\\b`,
  (match, reading, kind) => swapAll(match, reading, kind, null, { dropsSentence: "always" }),
);

const TURN_INTO = { leverage: "turn", leverages: "turns", leveraged: "turned", leveraging: "turning" } as const;
/** In front of a verb. "With more leverage" isn't one. */
const VERB_COMES_NEXT = /(?:^|[.!?\u2026:\n]["')]*\s*|\b(?:i|we|you|they|he|she|to|and|can|could|should|will|by|then|just|or|now|'ve|'ll|'d|'re|'m|am|are|is|start|started) )$/i;
/** "Leverage three old posts into a guide": "use" doesn't go with "into". */
export const leverageInto = shape(
  look("leverage", "buzzword", "strong", 'An office word for "use".'),
  `\\b(leverage[sd]?|leveraging)(?= (?:[\\w\u00A3$\u20AC%',-]+ ){1,8}into\\b)`,
  (match, reading, kind) =>
    VERB_COMES_NEXT.test(before(reading, match.index)) ? swapAll(match, reading, kind, TURN_INTO[match[1]!.toLowerCase() as keyof typeof TURN_INTO]) : null,
);

const HELP = { empower: "help", empowers: "helps", empowered: "helped", empowering: "helping" } as const;
/** "Empower women to negotiate" is "help women negotiate". */
export const empowerTo = shape(
  look("empower", "buzzword", "strong", "It says someone feels better, not what they can do now."),
  `\\b(empower(?:s|ed|ing)?) ((?!(?:you|me|by|with|to|and|in|at|as)\\b)(?:[\\w\u00A3$\u20AC%',-]+ ){1,5}?)to (?!(?:the|an?|my|your|our|their|his|her)\\b|\\d)`,
  (match, reading, kind) => {
    if (/\b(?:an?|the|so|very|more|most|really|truly|this|that|such) $/i.test(before(reading, match.index))) return null;
    const [whole, verb, whom] = match;
    const at = match.index + whole.length;
    const to = likeCase(verb!, HELP[verb!.toLowerCase() as keyof typeof HELP]);
    return {
      ...kind,
      start: match.index,
      end: at - 1,
      edits: [
        { start: match.index, end: match.index + verb!.length, text: to },
        { start: match.index + verb!.length + 1 + whom!.trimEnd().length, end: at - 1, text: "" },
      ],
    };
  },
);
