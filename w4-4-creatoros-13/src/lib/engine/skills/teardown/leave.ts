import { firstWith, type PostRead } from "./read";
import { isGated, sharesSecret, usesFear, usesScarcity } from "./features";
import { FEAR, SCARCITY, SECRET } from "../../lexicons/teardown";
import { countWords, unstop } from "../../text";
import { keysOf } from "../retention/script";
import { quote } from "../bio-auditor/tally";

/** Seven things that all start "the one that…" are somebody's shape, not a coincidence. */
function sharedShape(items: readonly string[]): string | null {
  if (items.length < 3) return null;
  const openings = items.map((item) => keysOf(item).slice(0, 3).join(" "));
  const [common] = [...new Set(openings)].map((opening) => ({ opening, times: openings.filter((other) => other === opening).length })).sort((a, b) => b.times - a.times);
  return common && common.times >= 3 && countWords(common.opening) >= 2 ? common.opening : null;
}

const times = (count: number, of: number) => (of > 1 && count > 1 ? ` ${count} of ${of} do it.` : "");

/** Lines and tactics to leave alone, so a teardown never turns into copying. */
export function whatToLeave(posts: readonly PostRead[]): string[] {
  const out: string[] = [];
  const all = posts.filter((post) => post.lines.length > 0);
  const having = (spot: (post: PostRead) => string | null) => all.flatMap((post) => {
    const line = spot(post);
    return line ? [{ post, line: quote(unstop(line).replace(/"/g, "'"), 90) }] : [];
  });

  const [secret] = having((post) => (post.isEnglish && SECRET.test(post.hook) ? sharesSecret(post) : null));
  if (secret) out.push(`${secret.line} is ${secret.post.name}'s line. It also promises a secret, and you'd have to have one.`);

  const gated = having(isGated).filter(({ line }) => /comment|dm|message/i.test(line));
  if (gated[0]) out.push(`Trading the answer for a comment: ${gated[0].line}. It hides the thing people came for, and you'd be sending every one by hand.${times(gated.length, all.length)}`);

  const afraid = having(usesFear);
  if (afraid[0]) out.push(`Fear: ${afraid[0].line}. You'd be the one making somebody feel behind.${times(afraid.length, all.length)}`);

  const scarce = having((post) => (FEAR.test(firstWith(post, SCARCITY) ?? "") ? null : usesScarcity(post)));
  if (scarce[0]) out.push(`Running out: ${scarce[0].line}. Only say it when it's true and you know it is.${times(scarce.length, all.length)}`);

  for (const post of all) {
    const shape = sharedShape(post.items);
    if (shape) out.push(`A list where everything starts "${shape}" is ${post.name}'s shape. Find one that's yours.`);
  }

  const quoted = new Set(secret ? [secret.post] : []);
  const strongest = all.find((post) => !quoted.has(post) && countWords(post.hook) >= 4);
  if (strongest) out.push(`Any opening line on this page, word for word. ${quote(unstop(strongest.hook), 90)} already belongs to ${strongest.name}.`);
  return out.slice(0, 6);
}
