import { percent, plural, stop, thousands } from "@/lib/engine/text";
import type { PhraseRole, VoiceProfile } from "@/lib/engine/types";

/**
 * The same `voice-profile.md` the /voice-cloner skill writes, so a profile made
 * in the studio works with the skills and the other way round. The headings, the
 * table columns and their order are part of the format. Change them in both.
 */

const PLACE: Record<PhraseRole, string> = {
  opener: "Opener",
  turn: "Turn",
  verdict: "Verdict",
  closer: "Closer",
  aside: "Aside",
  other: "Anywhere",
};

/** The file is read by a person as well, and six is what the skill asks for. */
const MOST_SEARCH_WORDS = 6;

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();
const cell = (text: string) => oneLine(text).replace(/\|/g, "\\|");
const quoted = (text: string) => `"${oneLine(text)}"`;

/** A table, or a plain sentence when there is nothing to put in it. */
function table(columns: readonly string[], rows: readonly (readonly string[])[], empty: string): string {
  if (rows.length === 0) return empty;
  const line = (cells: readonly string[]) => `| ${cells.map(cell).join(" | ")} |`;
  return [line(columns), `|${columns.map(() => "---").join("|")}|`, ...rows.map(line)].join("\n");
}

const bullets = (items: readonly string[]) => items.map((item) => `- ${item}`).join("\n");

function wordsOf(profile: VoiceProfile, kind: "topic" | "flavor"): string {
  const words = profile.vocabulary.filter((term) => term.kind === kind).map((term) => term.word);
  return words.length > 0 ? words.join(", ") : "nothing that stands out yet";
}

function audienceOf({ niche }: VoiceProfile): string {
  if (!niche.audience) return "Not named in these transcripts.";
  return niche.audienceEvidence ? `${niche.audience}. ${quoted(niche.audienceEvidence)}` : niche.audience;
}

export function voiceProfileMarkdown(profile: VoiceProfile): string {
  const { creator, sources, confidence, tone, rhythm, phrases, habits, avoid, humor, pov, niche, facts } = profile;
  const name = oneLine(creator.name) || "[creator name]";
  const handle = oneLine(creator.handle) || "[handle]";

  const sections: readonly (readonly [string, string])[] = [
    ["Tone", table(["Axis", "0 to 100", "What was counted"], tone.map((axis) => [axis.label, String(axis.value), toneNote(axis)]), "")],
    [
      "Rhythm",
      bullets([
        `Average sentence: ${rhythm.avgWords} words`,
        `Four words or fewer: ${percent(rhythm.shortShare)} of lines`,
        `Questions: ${percent(rhythm.questionShare)} of lines`,
        `Pattern: ${oneLine(rhythm.pattern)}`,
      ]),
    ],
    [
      "Phrases to reuse",
      table(
        ["Phrase", "Where it goes", "Heard in"],
        phrases.map((phrase) => [phrase.text, PLACE[phrase.role], `${phrase.transcripts} of ${sources.transcripts}`]),
        "No phrase comes back in these transcripts yet.",
      ),
    ],
    ["Habits", table(["Habit", "Example"], habits.map((habit) => [habit.label, quoted(habit.example)]), "None heard in these transcripts.")],
    ["Words they use", bullets([`What they talk about: ${wordsOf(profile, "topic")}`, `How they say it: ${wordsOf(profile, "flavor")}`])],
    ["Avoid", table(["Word or phrase", "Why"], avoid.map((item) => [item.term, item.reason]), "Nothing on the list yet.")],
    ["Humor", [stop(humor.style), ...humor.examples.map(quoted)].join(" ")],
    ["Point of view", oneLine(pov.summary)],
    [
      "Niche and audience",
      bullets([
        `Niche: ${oneLine(niche.label) || "Not settled in these transcripts."}`,
        `Search words: ${niche.keywords.slice(0, MOST_SEARCH_WORDS).join(", ") || "None yet."}`,
        `Audience: ${audienceOf(profile)}`,
      ]),
    ],
    [
      "Facts that are safe to repeat",
      facts.length > 0 ? bullets(facts.map((fact) => `${oneLine(fact.text)}: ${quoted(fact.quote)}`)) : "None stated in these transcripts.",
    ],
  ];

  return [
    `# Voice profile: ${name} (@${handle})`,
    "> Draft-only: nothing is posted or sent. This file describes how someone talks. It gives no access to any account.",
    `Built from ${plural(sources.transcripts, "transcript")}, ${thousands(sources.words)} words. Confidence: ${confidence.level}. ${oneLine(confidence.reason)}`,
    ...sections.map(([heading, body]) => `## ${heading}\n${body}`),
  ].join("\n\n") + "\n";
}

/** Says so when the creator moved the slider, because then the count no longer explains the number. */
function toneNote({ evidence, overridden, measured }: VoiceProfile["tone"][number]): string {
  return overridden ? `Set by hand. Counted ${measured}: ${evidence}` : evidence;
}
