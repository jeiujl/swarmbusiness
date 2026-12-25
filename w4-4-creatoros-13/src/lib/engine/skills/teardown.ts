import { countWords } from "../text";
import type { TeardownInput, TeardownPattern, TeardownReport } from "../types";
import { classifyHook, scoreHook } from "./hook-scorer";
import { findTells } from "./humanizer";
import { PATTERNS } from "./teardown/features";
import { findGaps } from "./teardown/gaps";
import { whatToLeave } from "./teardown/leave";
import { readPost, type PostRead } from "./teardown/read";
import { formatOf, structureOf } from "./teardown/shape";

/** Something at least half the posts do. With one post there's nothing to share it with. */
function findPatterns(posts: readonly PostRead[]): TeardownPattern[] {
  const readable = posts.filter((post) => post.isEnglish && post.lines.length > 0);
  if (readable.length < 2) return [];
  return PATTERNS.flatMap(({ label, spot }) => {
    const examples = readable.flatMap((post) => spot(post) ?? []);
    const isShared = examples.length >= 2 && examples.length >= readable.length / 2;
    return isShared ? [{ label: label(readable), count: examples.length, of: readable.length, example: examples[0]! }] : [];
  }).sort((a, b) => b.count - a.count);
}

/**
 * Takes pasted posts apart and counts what they share. It reads the text and
 * nothing else, so it never says how a post did: nobody pasted that.
 */
export function tearDown({ posts, voice }: TeardownInput): TeardownReport {
  const read = posts.map(readPost);
  return {
    posts: read.map((item) => {
      const formula = classifyHook(item.hook);
      return {
        postId: item.post.id,
        account: item.name,
        hook: item.hook,
        formula,
        hookScore: scoreHook(item.hook),
        format: formatOf(item, formula),
        structure: structureOf(item, formula),
        cta: item.asks.length > 0 ? item.asks.join(" ") : null,
        words: countWords(item.post.text),
        tells: findTells(item.post.text).length,
      };
    }),
    patterns: findPatterns(read),
    gaps: findGaps(read, voice),
    doNotCopy: whatToLeave(read),
  };
}
