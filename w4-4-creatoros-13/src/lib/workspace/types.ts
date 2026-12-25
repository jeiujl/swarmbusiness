import type {
  BioInput,
  CalendarGoal,
  CommentItem,
  CompetitorPost,
  ContentBrief,
  CreatorIdentity,
  CtaGoal,
  DmItem,
  DraftStatus,
  ReelSeconds,
  SkillId,
  Transcript,
  VoiceOverrides,
} from "@/lib/engine/types";

/** A demo creator as written in a fixture file. */
export interface CreatorSeed {
  id: string;
  isDemo: true;
  label: string;
  about: string;
  creator: CreatorIdentity;
  transcripts: Transcript[];
  bio: BioInput;
  brief: ContentBrief;
  /** Hooks the creator wrote, scored next to the drafted ones. */
  hookCandidates: string[];
  /** Copy that sounds machine-made, for the De-AI Pass. */
  roughDraft: string;
  /** A rambling first take, for the Retention Editor and the CTA Bridge. */
  roughScript: string;
  /** Which transcript the comments are on. */
  latestReelId: string;
  comments: CommentItem[];
  dms: DmItem[];
  competitorPosts: CompetitorPost[];
  cta: { goal: CtaGoal; offer: string };
  calendar: { weeks: 2 | 3 | 4; postsPerWeek: number; focus: CalendarGoal };
}

/**
 * Everything one creator has put in, plus the decisions they have made about
 * the drafts. Drafts themselves are never stored: they are worked out from this
 * every time, so they can't go stale.
 */
export interface CreatorWorkspace {
  id: string;
  /** True for the fictional personas that ship with the studio. */
  isDemo: boolean;
  label: string;
  about: string;
  creator: CreatorIdentity;

  transcripts: Transcript[];
  /** Ids of the transcripts the voice is built from. */
  selectedTranscripts: string[];
  voiceOverrides: VoiceOverrides;
  /** Once locked, the transcripts and sliders stay put until the creator unlocks them. */
  voiceLocked: boolean;

  bio: BioInput;
  brief: ContentBrief;
  hookCandidates: string[];
  /** The hook to build on. Null means the top-ranked one. */
  chosenHook: string | null;
  reelSeconds: ReelSeconds;
  humanizeText: string;

  latestReelId: string | null;
  comments: CommentItem[];
  dms: DmItem[];

  carouselSlides: number;
  competitorPosts: CompetitorPost[];
  retentionScript: string;
  cta: { content: string; goal: CtaGoal; offer: string };
  calendar: {
    weeks: 2 | 3 | 4;
    postsPerWeek: number;
    /** "YYYY-MM-DD" */
    startDate: string;
    focus: CalendarGoal;
  };

  /** How many times the creator has asked each skill for another take. */
  variants: Partial<Record<SkillId, number>>;

  /** Review decisions and hand edits, keyed by draft id. */
  statuses: Record<string, DraftStatus>;
  edits: Record<string, string>;
  /** Facts typed into [bracketed slots], keyed by the slot label in lower case. */
  slotValues: Record<string, string>;
}

export interface StudioState {
  version: 1;
  activeId: string;
  /** Order in the switcher. */
  order: string[];
  creators: Record<string, CreatorWorkspace>;
}
