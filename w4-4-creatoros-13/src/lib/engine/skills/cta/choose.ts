import { countWords, stop } from "../../text";
import type { CtaOption, Score, VoiceProfile } from "../../types";
import { inVoice, toneOf } from "../../voice-kit";
import { keysOf } from "../retention/script";
import { telling } from "./score";
import type { Detail } from "./details";
import type { Line } from "./write";

/** One way of asking, tied to one detail. */
export interface Idea extends Line {
  kind: Detail["kind"] | "gap";
  anchor: string;
}

type Option = Omit<CtaOption, "id"> & { idea: Idea };

interface Brief {
  /** The creator's own lines, best first, for ideas that need one in front. */
  lines: readonly string[];
  score: (text: string) => Score;
  voice: VoiceProfile;
  size: number;
  take: number;
  /** What to fall back on when the content gives nothing to work with. */
  spare: Idea;
  hasContent: boolean;
}

const NOTHING_YET = "Paste the script or caption this has to end. The ask grows out of something you say in it, and there's nothing here yet.";

const ONE_MORE = "That's everything this script gives an ask to hold on to. This one waits for a detail only you know.";

/** How well each kind of detail carries an ask, when the scores can't tell them apart. */
const CARRIES: Readonly<Record<Idea["kind"], number>> = {
  handed: 5,
  having: 4,
  mistake: 4,
  "share-of": 4,
  claim: 3,
  trigger: 3,
  problem: 3,
  event: 2,
  result: 2,
  advice: 1,
  time: -3,
  topic: -8,
  identity: -8,
  gap: -99,
};

/** After this many takes the content has nothing new to give, so they come round again. */
const TAKES = 6;

const WHY: Readonly<Record<Idea["kind"], string>> = {
  handed: "They'll get that offer, or one like it. This puts you in their head when it comes.",
  claim: "They'll hear that line again, and next time they'll hear you as well.",
  problem: "Anybody with that problem knows it's for them.",
  event: "It hangs on something that happens anyway, so there's nothing to remember.",
  mistake: "It catches them right before the thing you just warned them about.",
  trigger: "It names the moment they'll need this, in words you just used.",
  having: "Everybody watching has been there, so they know when they'll want this back.",
  "share-of": "It turns the line they'll remember into something to check for.",
  result: "It names the thing they'd be saving it for.",
  time: "A time they can picture is easier to hold on to than \"later\".",
  advice: "It hangs on the one thing you told them to do.",
  identity: "It says who it's for, so the right people feel spoken to.",
  topic: "It stays on the subject. A number or a moment from the script would make it stronger.",
  gap: "There's no number, person or moment in here yet for an ask to hold on to. Fill the gap, or paste more of the script.",
};

/** Formal speakers ask politely and finish their words. */
function inTheirManner(text: string, voice: VoiceProfile): string {
  const said = inVoice(text, voice);
  if (toneOf(voice, "casual") >= 35) return said;
  return said
    .replace(/^Be honest\. /, "")
    .replace(/, or is that just me\?/, " already?")
    .replace(/\bwho'd\b/g, "who would")
    .replace(/\bone's for\b/g, "one is for")
    .replace(/, (save|send|tell|follow|message|tap)\b/, (_, ask: string) => `, please ${ask}`)
    .replace(/(^|[.?!] )(Save it|Save this|Send them this|Send this|Tell me|Tap the link|Follow|Message me)\b/, (_, before: string, ask: string) => `${before}Please ${ask.charAt(0).toLowerCase()}${ask.slice(1)}`);
}

const repeats = (line: string, ask: string) => {
  const asked = new Set(telling(ask));
  const shared = telling(line).filter((key) => asked.has(key)).length;
  return shared >= 2 || (shared === 1 && telling(line).length <= 2);
};

function finish(idea: Idea, lead: string, { voice, score }: Brief): Option {
  const bridge = inTheirManner(idea.bridge ?? lead, voice);
  const ask = inTheirManner(idea.ask, voice);
  const full = [bridge, ask].filter(Boolean).map(stop).join(" ");
  return { idea, bridge, ask, full, anchor: idea.anchor, why: WHY[idea.kind], score: score(full) };
}

/** Longer than this and people have gone before the ask. */
const COMFORTABLE = 24;

export function chooseTake(ideas: readonly Idea[], brief: Brief): Option[] {
  const seen = { text: new Set<string>(), pair: new Map<string, number>(), lead: new Map<string, number>() };
  let chosen: Option[] = [];
  for (let turn = 0; turn <= brief.take % TAKES; turn++) {
    chosen = [];
    while (chosen.length < brief.size) {
      const best = pickNext(ideas, chosen, seen, brief);
      if (!best) break;
      chosen.push(best);
    }
    for (const { full, idea, bridge } of chosen) {
      seen.text.add(full);
      seen.pair.set(detailOf(idea), (seen.pair.get(detailOf(idea)) ?? 0) + 1);
      if (idea.bridge === null && bridge) seen.lead.set(bridge, (seen.lead.get(bridge) ?? 0) + 1);
    }
  }
  if (chosen.length < brief.size) {
    // One gap to fill beats a third go at the same detail. With nothing pasted, it's all there is.
    const spare = finish(brief.spare, "", brief);
    const why = chosen.length > 0 ? ONE_MORE : brief.hasContent ? spare.why : NOTHING_YET;
    chosen = [...chosen, { ...spare, why }];
  }
  return chosen.sort((a, b) => b.score.total - a.score.total);
}

const detailOf = ({ kind, anchor }: Idea) => `${kind}:${anchor}`;

interface Seen {
  text: Set<string>;
  pair: Map<string, number>;
  lead: Map<string, number>;
}

function pickNext(ideas: readonly Idea[], chosen: readonly Option[], seen: Seen, brief: Brief): Option | null {
  const usedLeads = new Set(chosen.map((option) => option.bridge));
  const leads = [...brief.lines].sort((a, b) => (seen.lead.get(a) ?? 0) - (seen.lead.get(b) ?? 0));
  const usedShapes = new Set(chosen.map(({ idea }) => idea.shape));
  const usedDetails = new Set(chosen.map(({ idea }) => detailOf(idea)));
  const usedKinds = new Set(chosen.map(({ idea }) => idea.kind));

  const worth = ({ idea, full, score }: Option) =>
    score.total +
    CARRIES[idea.kind] -
    (usedDetails.has(detailOf(idea)) ? 45 : 0) -
    (seen.text.has(full) ? 60 : 0) -
    (usedKinds.has(idea.kind) ? 14 : 0) -
    (usedShapes.has(idea.shape) ? 9 : 0) -
    (seen.pair.get(detailOf(idea)) ?? 0) * 7 -
    Math.max(0, countWords(full) - COMFORTABLE) * 2;

  const open = ideas
    .map((idea) => finish(idea, idea.bridge === null ? (leads.find((line) => !usedLeads.has(inTheirManner(line, brief.voice)) && !repeats(line, idea.ask)) ?? "") : "", brief))
    .filter((option) => !chosen.some((other) => other.ask === option.ask && option.idea.bridge === null) && !chosen.some((other) => other.full === option.full));
  return open.sort((a, b) => worth(b) - worth(a) || keysOf(a.full).length - keysOf(b.full).length)[0] ?? null;
}
