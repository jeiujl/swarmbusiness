import { isSubject } from "../grammar";
import { keysIn, look, shape, swapAll } from "./shape";

/** Sentence patterns from captions about food, homes and feelings. */

/** "Stretch for five minutes, your back will thank you." The stretch stays. */
export const willThankYou = shape(
  look("will-thank-you", "sign-off", "mild", "Taste buds don't write letters."),
  `(?:,? (?:and|because) |, )?\\byour (?:[\\w'-]+ ){1,3}will (?:absolutely |definitely |really )?thank you(?: for (?:it|this|that))?(?: later| tomorrow)?(?=[.,!?\\u2026\\n]|$| \\p{Extended_Pictographic})`,
  (match, reading, kind) => swapAll(match, reading, kind, null, { dropsSentence: "when empty" }),
);

/** "At Fern & Fell, we understand that every love story is unique. That's why we take our time." */
export const everyStory = shape(
  look("every-story", "stock-phrase", "mild", "True of everybody, so it says nothing about them."),
  `(\\b(?:here )?at [^,.!?\\n]{2,40}, )?((?:we|i) (?:believe|understand|know|feel) (?:that )?)?\\bevery (?:[\\w'-]+ ){1,3}(?:is (?:unique|different|special)|(?:tells|has) a story(?: to tell)?)(?=[.!?\\n]|$)([.!] that's why(?= (?:we|i|our|my)\\b))?`,
  (match, reading, kind) => {
    const [whole, place = "", belief, reason] = match;
    // "Every dog is different" is fair enough on its own.
    if (!belief && !reason && !/ a story/i.test(whole)) return null;
    const { index } = match;
    const end = index + whole.length;
    const start = reason ? index + place.length : index;
    return { ...kind, start: index, end, edits: [{ start, end, text: "" }] };
  },
);

const isAboutUs = (text: string) => /\b(?:we|our|us|we're|we've)\b/i.test(text) && !/\b(?:i|my|me|i'm|i've)\b/i.test(text);
/** "There's something magical about the first sip": somebody loves the first sip. */
export const somethingMagical = shape(
  look("something-magical", "stock-phrase", "mild", "It says there is something and stops there."),
  `\\bthere(?:'s| is) (?:just )?something (?:(?:so|truly|really|deeply|quietly|undeniably) )?(?:magical|special|beautiful|powerful) about(?= \\w)`,
  (match, reading, kind) => swapAll(match, reading, kind, isAboutUs(reading.flat) ? "we love" : "I love"),
);

/** "Stop guessing. Start growing." */
export const stopStart = shape(
  look("stop-start", "stock-phrase", "mild", "A slogan with both halves empty."),
  `\\bstop [a-z]+ing(?: [^.!?\\n]{1,30})?[.!,]? (?:and )?start (?:growing|living|thriving|winning|creating|doing|earning|converting|scaling|building|selling|connecting|succeeding|shining)(?=[.!?\\n]|$)`,
  (match, reading, kind) => swapAll(match, reading, kind, null, { dropsSentence: "when empty" }),
);

/** "Focus on what truly matters: your students." */
export const whatMatters = shape(
  look("what-matters", "stock-phrase", "mild", "It makes the reader wait for the noun."),
  `\\b(focus(?:ing)? on|(?:more )?time (?:on|for|with)) (?:what|the things that) (?:truly |really |actually )?matters?(?: (?:the )?most)?(?: to you)?(?: ?[\\u2014\\u2013:] ?| - |, )(?=(?:your|the|my|our|their)\\b)`,
  (match, _, kind) => {
    const start = match.index;
    const end = start + match[0].length;
    return { ...kind, start, end, edits: [{ start: start + match[1]!.length, end, text: " " }] };
  },
);

/** "Your go-to spot for all your baking needs." */
export const allYourNeeds = shape(
  look("all-your-needs", "stock-phrase", "mild", "A sign over a hardware shop."),
  `\\bfor all (?:of )?your ((?:[\\w'-]+ ){0,3}?)needs\\b`,
  (match, reading, kind) => swapAll(match, reading, kind, match[1] ? `for ${match[1].trim()}` : null),
);

/** "Fast forward to today: I run the shop." */
export const fastForward = shape(
  look("fast-forward", "stock-phrase", "mild", "A film trailer for a career."),
  `\\bfast[- ]forward to (today|now)(?:[:,]| ?\\u2014)?(?= )`,
  (match, reading, kind) => {
    const end = match.index + match[0].length;
    const isClause = isSubject(keysIn(reading, end, end + 20)[0] ?? "");
    return swapAll(match, reading, kind, `${match[1]!.toLowerCase()}${isClause ? "" : ":"}`);
  },
);

/** "Planning can take hours, but it doesn't have to." */
export const doesntHaveTo = shape(
  look("doesnt-have-to", "stock-phrase", "mild", "This is where the advert turns to the camera."),
  `,? but (?:it|they|that|this) (?:doesn't|don't|does not|do not) (?:have|need) to(?: be)?(?: (?:that way|this way|like (?:that|this)|(?:so |that )?(?:hard|complicated|difficult|scary|stressful)))?(?=[.!?\\n]|$| \\p{Extended_Pictographic})`,
  (match, reading, kind) => swapAll(match, reading, kind, null, { dropsSentence: "when empty" }),
);

/** "The fascinating world of sourdough" is sourdough. */
export const worldOf = shape(
  look("world-of", "stock-phrase", "mild", "Name the part you mean."),
  `\\bthe (?:(?:fascinating|wonderful|exciting|magical|wide|vast|beautiful|colou?rful|amazing|incredible|complex|mysterious|enchanting|delicious|whole),? )+world of(?= \\w)`,
  (match, reading, kind) => swapAll(match, reading, kind, null),
);
