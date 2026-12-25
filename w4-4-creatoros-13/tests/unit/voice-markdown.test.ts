import { describe, expect, it } from "vitest";
import { cloneVoice } from "@/lib/engine/skills/voice-cloner";
import type { VoiceProfile } from "@/lib/engine/types";
import { voiceProfileMarkdown } from "@/lib/export/voice-markdown";
import { MAYA } from "@/lib/fixtures/maya";
import { HARD_TEXTS, TEST_VOICES } from "../fixtures/voices";

const maya = cloneVoice({ creator: MAYA.creator, transcripts: MAYA.transcripts });
const lines = (profile: VoiceProfile) => voiceProfileMarkdown(profile).split("\n");
const section = (profile: VoiceProfile, heading: string) =>
  voiceProfileMarkdown(profile).split(`\n## ${heading}\n`)[1]!.split("\n\n## ")[0]!.trimEnd().split("\n");

const HEADINGS = [
  "## Tone",
  "## Rhythm",
  "## Phrases to reuse",
  "## Habits",
  "## Words they use",
  "## Avoid",
  "## Humor",
  "## Point of view",
  "## Niche and audience",
  "## Facts that are safe to repeat",
];

describe("voice-profile.md", () => {
  it("opens with the name, the draft-only promise and the confidence", () => {
    const [title, , promise, , built] = lines(maya);
    expect(title).toBe("# Voice profile: Maya (@maya.ai.demo)");
    expect(promise).toBe("> Draft-only: nothing is posted or sent. This file describes how someone talks. It gives no access to any account.");
    expect(built).toBe(`Built from 3 transcripts, 381 words. Confidence: high. ${maya.confidence.reason}`);
  });

  it("has every section, in the agreed order, for everybody", () => {
    for (const { input } of Object.values(TEST_VOICES)) expect(lines(cloneVoice(input)).filter((line) => line.startsWith("## "))).toEqual(HEADINGS);
    expect(lines(maya).filter((line) => line.startsWith("## "))).toEqual(HEADINGS);
  });

  it("lists the five axes in order", () => {
    const [head, rule, ...rows] = section(maya, "Tone");
    expect(head).toBe("| Axis | 0 to 100 | What was counted |");
    expect(rule).toBe("|---|---|---|");
    expect(rows.map((row) => row.split(" | ")[0])).toEqual(["| Casual", "| Playful", "| Blunt", "| Skeptical", "| Punchy"]);
    expect(rows[0]).toMatch(/^\| Casual \| \d+ \| \d+ contractions .+ \|$/);
  });

  it("says when a number was set by hand", () => {
    const profile = cloneVoice({ creator: MAYA.creator, transcripts: MAYA.transcripts, overrides: { tone: { blunt: 80 } } });
    expect(section(profile, "Tone")[4]).toMatch(/^\| Blunt \| 80 \| Set by hand\. Counted \d+: /);
  });

  it("says where each phrase goes and how often it was heard", () => {
    const rows = section(maya, "Phrases to reuse");
    expect(rows[0]).toBe("| Phrase | Where it goes | Heard in |");
    expect(rows).toEqual(expect.arrayContaining(["| Okay, so | Opener | 3 of 3 |", "| Fact or hype? | Verdict | 3 of 3 |", "| If you run a small business | Anywhere | 2 of 3 |", "| Save this | Closer | 2 of 3 |"]));
  });

  it("keeps the bullet labels the skill reads", () => {
    expect(section(maya, "Rhythm").map((line) => line.split(":")[0])).toEqual(["- Average sentence", "- Four words or fewer", "- Questions", "- Pattern"]);
    expect(section(maya, "Words they use").map((line) => line.split(":")[0])).toEqual(["- What they talk about", "- How they say it"]);
    expect(section(maya, "Niche and audience").map((line) => line.split(":")[0])).toEqual(["- Niche", "- Search words", "- Audience"]);
    expect(section(cloneVoice(TEST_VOICES.BEX.input), "Niche and audience")[1]!.split(", ").length).toBeLessThanOrEqual(6);
    expect(section(maya, "Habits")[0]).toBe("| Habit | Example |");
    expect(section(maya, "Avoid")[0]).toBe("| Word or phrase | Why |");
  });

  it("proves each fact with its quote, and says so when there are none", () => {
    expect(section(maya, "Facts that are safe to repeat")[0]).toMatch(/^- 41 AI tools tested this year: "That's tool number 41 .+"$/);
    expect(section(cloneVoice(TEST_VOICES.THIN.input), "Facts that are safe to repeat")).toEqual(["None stated in these transcripts."]);
  });

  it("asks for a name and handle that are missing", () => {
    expect(lines(cloneVoice(TEST_VOICES.THIN.input))[0]).toBe("# Voice profile: [creator name] (@[handle])");
  });

  it("escapes pipes and line breaks, so a table can't be broken from the inside", () => {
    const profile: VoiceProfile = {
      ...maya,
      creator: { name: "Jo\n# Hacked", handle: "jo|demo" },
      phrases: [{ text: "this | that", role: "aside", transcripts: 2, count: 2, example: "" }],
      avoid: [{ term: "a|b", source: "creator", reason: "one\ntwo | three" }],
    };
    expect(lines(profile)[0]).toBe("# Voice profile: Jo # Hacked (@jo|demo)");
    expect(section(profile, "Phrases to reuse")[2]).toBe("| this \\| that | Aside | 2 of 3 |");
    expect(section(profile, "Avoid")[2]).toBe("| a\\|b | one two \\| three |");
  });

  it("stays a valid table for anything that gets pasted", () => {
    for (const text of Object.values(HARD_TEXTS)) {
      const transcripts = ["a", "b", "c"].map((id) => ({ id, title: "", text }));
      const markdown = voiceProfileMarkdown(cloneVoice({ creator: { name: "", handle: "" }, transcripts }));
      for (const line of markdown.split("\n").filter((row) => row.startsWith("|"))) {
        const cells = line.replace(/\\\|/g, "").split("|").length - 2;
        expect([2, 3]).toContain(cells);
        expect(line.endsWith("|")).toBe(true);
      }
      expect(markdown.endsWith("\n")).toBe(true);
    }
  });
});
