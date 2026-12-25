import { literalOf, type CatalogIndex } from "@/lib/engine/book-index";
import type { Atom } from "@/lib/engine/text";
import type { Token } from "@/lib/engine/tokens";
import { isDescribing, type Meaning } from "@/lib/engine/words";

/** What one line asks for: its words with the part each of them plays. */

export type Role =
  | "part"
  | "code"
  /** Names the thing: "connector", "breaker". */
  | "noun"
  /** Describes it: "compression", "tamper resistant". */
  | "feature"
  | "fact"
  | "brand"
  | "number"
  /** A word neither the trade table nor the catalog knows. */
  | "unknown"
  /** Can speak for an item, never against one. */
  | "support";

export interface AskWord {
  token: Token;
  role: Role;
  /** The word that says what kind of thing it is. */
  head: boolean;
}

export interface Ask {
  words: AskWord[];
  /** The heading the line stands under. */
  heading: Token[];
  /** Everything any of its words may stand for. */
  means: Set<Meaning>;
  hasNoun: boolean;
  parts: AskWord[];
  /** The words as written, spaced and in lower case. */
  literal: string;
  /** Two asks with the same key get the same answer. */
  key: string;
}

/** After these comes what the item is for, not what it is. */
const PURPOSE = new Set(["for", "para", "fits", "fit"]);

const isNoun = (token: Token, index: CatalogIndex) =>
  token.means.some((m) => index.nouns.has(m)) ||
  // "hole saw": a thing we know of and do not stock.
  token.means.some((m) => /^[a-z]/.test(m) && !m.includes(":") && !index.answers(m) && !isDescribing(m));

function roleOf(token: Token, index: CatalogIndex): Role | null {
  switch (token.kind) {
    case "part":
    case "code":
    case "fact":
    case "brand":
    case "number":
    case "unknown":
      return token.kind;
    case "word":
      return isNoun(token, index) ? "noun" : "feature";
    case "unit":
    case "chat":
      return token.means.length > 0 ? "support" : null;
    default:
      return null;
  }
}

/** "90" is an elbow when nothing else says what it is, and then its degrees count. */
function nameByBend(words: AskWord[]) {
  const bend = words.find(({ role, token }) => role === "number" && token.means.includes("elbow"));
  if (!bend) return;
  const degrees = bend.token.means.filter((m) => m.startsWith("@degrees="));
  bend.role = "noun";
  words.push({ token: { ...bend.token, kind: "fact", means: degrees }, role: "fact", head: false });
}

/** The noun that says what kind of thing is asked for: the last one, or what stands right behind it. */
function headOf(words: AskWord[]): AskWord | undefined {
  const head = words.findLast((word) => word.role === "noun");
  // "breaker lockout" is a lockout, whatever that is.
  const after = head && words[words.indexOf(head) + 1];
  return after?.role === "unknown" && after.token.at === head!.token.next ? after : head;
}

export function askOf(tokens: Token[], atoms: Atom[], index: CatalogIndex, heading: Token[] = []): Ask {
  const words: AskWord[] = [];
  let purpose = false;
  for (const token of tokens) {
    if (PURPOSE.has(token.value) && words.length > 0) purpose = true;
    const role = roleOf(token, index);
    if (role) words.push({ token, role: purpose && role !== "part" ? "support" : role, head: false });
  }
  if (!words.some((word) => word.role === "noun")) nameByBend(words);
  const head = headOf(words);
  if (head) head.head = true;
  const literal = tokens.map((token) => literalOf(atoms.slice(token.at, token.next))).filter(Boolean).join(" ");
  const playing = (word: AskWord) => word.role[0] + (word.token.means.join("|") || word.token.value);

  return {
    words,
    heading,
    means: new Set(words.flatMap(({ token }) => token.means)),
    hasNoun: words.some((word) => word.role === "noun"),
    parts: words.filter((word) => word.role === "part"),
    literal,
    key: `${literal} / ${words.map(playing).join(" ")} / ${heading.map((t) => t.means.join("|")).join(" ")}`,
  };
}
