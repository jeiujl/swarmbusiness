import { literalOf, type CatalogIndex } from "@/lib/engine/book-index";
import type { Atom } from "@/lib/engine/text";
import type { Token } from "@/lib/engine/tokens";
import { isNoun } from "@/lib/engine/traits";
import type { Meaning } from "@/lib/engine/words";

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
  /** Taken from the line above or the heading, because this one leaves it out. */
  lent: boolean;
}

export interface Ask {
  words: AskWord[];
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
  words.push({ token: { ...bend.token, kind: "fact", means: degrees }, role: "fact", head: false, lent: false });
}

/** "Loctite 242, small tube": nothing Loctite makes is called a tube, so that is only what it comes in. */
function setContainersAside(words: AskWord[], index: CatalogIndex) {
  const makers = words.flatMap(({ role, token }) => (role === "brand" ? token.means : []));
  if (makers.length === 0) return;
  const sold = (token: Token) => makers.some((maker) => token.means.some((key) => index.madeBy.get(maker)?.has(key)));
  for (const word of words) if (word.role === "noun" && word.token.unit && !sold(word.token)) word.role = "support";
}

/** The noun that says what kind of thing is asked for: the last one, or what stands right behind it. */
function headOf(words: AskWord[]): AskWord | undefined {
  const head = words.findLast((word) => word.role === "noun");
  // "breaker lockout" is a lockout, whatever that is.
  const after = head && words[words.indexOf(head) + 1];
  return after?.role === "unknown" && after.token.at === head!.token.next ? after : head;
}

export function askOf(own: Token[], atoms: Atom[], index: CatalogIndex, lent: Token[] = []): Ask {
  const words: AskWord[] = [];
  let purpose = false;
  const add = (token: Token, isLent: boolean) => {
    const role = roleOf(token, index);
    if (role) words.push({ token, role: purpose && role !== "part" ? "support" : role, head: false, lent: isLent });
  };
  // Borrowed words go where people would have put them: sizes in front, the thing itself last.
  const names = (token: Token) => token.kind === "word";
  const front = lent.filter((token) => !names(token));
  const back = lent.filter(names);
  for (const token of front) add(token, true);
  for (const token of own) {
    if (PURPOSE.has(token.value) && words.length > front.length) purpose = true;
    add(token, false);
  }
  purpose = false;
  for (const token of back) add(token, true);
  setContainersAside(words, index);
  if (!words.some((word) => word.role === "noun")) nameByBend(words);
  const head = headOf(words);
  if (head) head.head = true;
  const literal = [...front, ...own, ...back].map((token) => literalOf(atoms.slice(token.at, token.next))).filter(Boolean).join(" ");
  const playing = (word: AskWord) => (word.lent ? "+" : "") + word.role[0] + (word.token.means.join("|") || word.token.value);

  return {
    words,
    means: new Set(words.flatMap(({ token }) => token.means)),
    hasNoun: words.some((word) => word.role === "noun"),
    parts: words.filter((word) => word.role === "part"),
    literal,
    key: `${literal} / ${words.map(playing).join(" ")}`,
  };
}
