import type { TellCategory } from "../types";

/**
 * Words and phrases that make a draft sound like a machine wrote it.
 *
 * Every inflected form is written out next to what a person would say in that
 * exact spot, because "delving into" and "delve" need different repairs. Shapes
 * that no list can hold (the contrast pivot, stacked adjectives, dashes) live in
 * `skills/humanizer/shapes/`.
 *
 * Forms are lower case with straight apostrophes. A hyphen and a space count as
 * the same thing, so "cutting-edge" also catches "cutting edge".
 */
export interface AiTell {
  id: string;
  category: TellCategory;
  severity: "strong" | "mild";
  /** Why it gives the draft away, in one line. */
  reason: string;
  /** Null means the words go and nothing takes their place. */
  forms: Readonly<Record<string, string | null>>;
  /**
   * The sentence goes with it, unless there is a fact in there. "When empty"
   * also spares a sentence that has a few real words left.
   */
  cutsSentence?: "always" | "when empty";
  /** An honest use, by the words right after or right before: "unlock your phone". */
  honestAfter?: RegExp;
  honestBefore?: RegExp;
  /** Only a tell when one of these follows: "vibrant community", never "vibrant red". */
  onlyBefore?: RegExp;
  /** The same, for the words in front: "felt empowered". */
  onlyAfter?: RegExp;
  /** A verb that promises "better" and stops there. "Elevate your mornings" says nothing, whatever the noun. */
  vague?: true;
}

type Extra = Pick<AiTell, "cutsSentence" | "honestAfter" | "honestBefore" | "onlyBefore" | "onlyAfter" | "vague">;

const tell =
  (category: TellCategory, severity: AiTell["severity"]) =>
  (id: string, reason: string, forms: AiTell["forms"], extra: Extra = {}): AiTell => ({ id, category, severity, reason, forms, ...extra });

export const buzzword = tell("buzzword", "strong");
export const softBuzzword = tell("buzzword", "mild");
export const hype = tell("hype", "strong");
export const softHype = tell("hype", "mild");
export const stock = tell("stock-phrase", "strong");
export const softStock = tell("stock-phrase", "mild");
export const throat = tell("throat-clearing", "strong");
export const softThroat = tell("throat-clearing", "mild");
export const signOff = tell("sign-off", "strong");
export const softSignOff = tell("sign-off", "mild");

/** Possessives and articles that can sit between a verb and the thing: "unlock [your new] phone". */
const THE = "(?:the |a |an |your |my |his |her |their |our |this |that |its )?(?:own |new |old |front |back |other |whole )?";
export const after = (nouns: string) => new RegExp(`^ ?${THE}(?:${nouns})\\b`, "i");
/** Tested on the text in front: true when a new sentence, line or list item starts here. */
export const SENTENCE_START = /(?:^|[.!?\u2026:\n]["')\]]*\s*|\p{Extended_Pictographic}\uFE0F?\s*|(?:^|\n)[ \t]*(?:[-*\u2022\u2192]|\d{1,2}[.)])[ \t]+)$/u;
