import type { SkillId } from "@/lib/engine/types";

/**
 * One row per skill: what it is called in the studio, where it lives, and the
 * command that runs it in Claude Code. The nav, the Skills Library, the command
 * palette and the reports all read this list.
 */
export interface SkillMeta {
  id: SkillId;
  /** Position in the suggested run order, 1 to 13. */
  number: number;
  /** Name in the studio. */
  name: string;
  /** What it does for you, one short sentence. */
  summary: string;
  /** The studio page that runs it. */
  route: string;
  /** Slash command in Claude Code. */
  command: string;
  /** Where the skill saves its draft when you run it in Claude Code. */
  savesTo: string;
}

export const SKILLS: readonly SkillMeta[] = [
  {
    id: "voice-cloner",
    number: 1,
    name: "Voice Lock",
    summary: "Learns how you talk from three or more transcripts.",
    route: "/",
    command: "/voice-cloner",
    savesTo: "creatoros/voice-profile.md",
  },
  {
    id: "bio-auditor-0-to-100",
    number: 2,
    name: "Bio Audit",
    summary: "Scores your bio out of 100, then rewrites it.",
    route: "/bio",
    command: "/bio-auditor-0-to-100",
    savesTo: "creatoros/drafts/bio.md",
  },
  {
    id: "hook-scorer",
    number: 3,
    name: "Hook Lab",
    summary: "Writes hooks and ranks them, yours included.",
    route: "/hooks",
    command: "/hook-scorer",
    savesTo: "creatoros/drafts/hooks.md",
  },
  {
    id: "reel-scriptwriter",
    number: 4,
    name: "Reel Writer",
    summary: "Writes a timed script in your voice.",
    route: "/reel",
    command: "/reel-scriptwriter",
    savesTo: "creatoros/drafts/reel.md",
  },
  {
    id: "niche-series-finder",
    number: 5,
    name: "Series Finder",
    summary: "Finds series you could run for months.",
    route: "/series",
    command: "/niche-series-finder",
    savesTo: "creatoros/drafts/series.md",
  },
  {
    id: "de-ai-humanizer",
    number: 6,
    name: "De-AI Pass",
    summary: "Marks the phrases that sound like a machine and rewrites them.",
    route: "/de-ai",
    command: "/de-ai-humanizer",
    savesTo: "creatoros/drafts/humanized.md",
  },
  {
    id: "comment-reply-drafter",
    number: 7,
    name: "Comment replies",
    summary: "Drafts replies to comments, for you to post.",
    route: "/replies",
    command: "/comment-reply-drafter",
    savesTo: "creatoros/drafts/comment-replies.md",
  },
  {
    id: "dm-reply-drafter",
    number: 8,
    name: "DM replies",
    summary: "Sorts messages by intent and drafts replies, for you to send.",
    route: "/replies?inbox=dms",
    command: "/dm-reply-drafter",
    savesTo: "creatoros/drafts/dm-replies.md",
  },
  {
    id: "carousel-architect",
    number: 9,
    name: "Carousel",
    summary: "Plans a carousel slide by slide.",
    route: "/carousel",
    command: "/carousel-architect",
    savesTo: "creatoros/drafts/carousel.md",
  },
  {
    id: "competitor-teardown",
    number: 10,
    name: "Competitor Teardown",
    summary: "Finds the patterns in posts you paste, and the gaps.",
    route: "/teardown",
    command: "/competitor-teardown",
    savesTo: "creatoros/drafts/teardown.md",
  },
  {
    id: "retention-editor",
    number: 11,
    name: "Retention Editor",
    summary: "Finds where viewers drop off and tightens the script.",
    route: "/retention",
    command: "/retention-editor",
    savesTo: "creatoros/drafts/retention.md",
  },
  {
    id: "cta-bridge-builder",
    number: 12,
    name: "CTA Bridge",
    summary: "Writes an ask that grows out of the content.",
    route: "/cta",
    command: "/cta-bridge-builder",
    savesTo: "creatoros/drafts/cta.md",
  },
  {
    id: "content-calendar-planner",
    number: 13,
    name: "Calendar",
    summary: "Plans two to four weeks of drafts.",
    route: "/calendar",
    command: "/content-calendar-planner",
    savesTo: "creatoros/drafts/calendar.md",
  },
];

export function skillMeta(id: SkillId): SkillMeta {
  const meta = SKILLS.find((skill) => skill.id === id);
  if (!meta) throw new Error(`Unknown skill: ${id}`);
  return meta;
}

/** The draft-only promise, word for word, everywhere it appears. */
export const DRAFT_ONLY_BADGE = "Draft-only — nothing is posted or sent";
export const DRAFT_LABEL = "Draft — not sent";
