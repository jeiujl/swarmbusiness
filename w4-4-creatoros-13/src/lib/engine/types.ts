/**
 * The contract between the skills, the studio UI, the exports and the API.
 *
 * One entry per skill in `SkillIO`: what goes in, what comes out. The built-in
 * rules engine implements all thirteen, and an LLM adapter can replace any of
 * them one at a time (see `adapter.ts`) as long as it returns the same shapes.
 *
 * Draft-only by construction: nothing in here describes posting or sending.
 */

/* ------------------------------------------------------------------ */
/* Skills                                                              */
/* ------------------------------------------------------------------ */

export const SKILL_IDS = [
  "voice-cloner",
  "bio-auditor-0-to-100",
  "hook-scorer",
  "reel-scriptwriter",
  "niche-series-finder",
  "de-ai-humanizer",
  "comment-reply-drafter",
  "dm-reply-drafter",
  "carousel-architect",
  "competitor-teardown",
  "retention-editor",
  "cta-bridge-builder",
  "content-calendar-planner",
] as const;

export type SkillId = (typeof SKILL_IDS)[number];

export interface SkillIO {
  "voice-cloner": { input: VoiceInput; output: VoiceProfile };
  "bio-auditor-0-to-100": { input: BioAuditInput; output: BioAudit };
  "hook-scorer": { input: HookInput; output: HookReport };
  "reel-scriptwriter": { input: ReelInput; output: ReelScript };
  "niche-series-finder": { input: SeriesInput; output: SeriesReport };
  "de-ai-humanizer": { input: HumanizeInput; output: HumanizeReport };
  "comment-reply-drafter": { input: CommentInput; output: CommentReport };
  "dm-reply-drafter": { input: DmInput; output: DmReport };
  "carousel-architect": { input: CarouselInput; output: CarouselPlan };
  "competitor-teardown": { input: TeardownInput; output: TeardownReport };
  "retention-editor": { input: RetentionInput; output: RetentionReport };
  "cta-bridge-builder": { input: CtaInput; output: CtaReport };
  "content-calendar-planner": { input: CalendarInput; output: CalendarPlan };
}

export type SkillInput<K extends SkillId> = SkillIO[K]["input"];
export type SkillOutput<K extends SkillId> = SkillIO[K]["output"];

/* ------------------------------------------------------------------ */
/* Shared shapes                                                       */
/* ------------------------------------------------------------------ */

/**
 * Where a draft stands in the creator's own review. There is no "posted",
 * "sent" or "scheduled" state, on purpose: CreatorOS cannot do those things.
 */
export type DraftStatus = "draft" | "approved" | "archived";

/** Character offsets into a source string, `end` exclusive. */
export interface Span {
  start: number;
  end: number;
}

export interface ScoreCheck {
  id: string;
  label: string;
  max: number;
  earned: number;
  /** Plain-words reason for the points, quoting the text where possible. */
  note: string;
}

export interface ScoreLine {
  id: string;
  label: string;
  max: number;
  earned: number;
  checks: ScoreCheck[];
}

/** Every 0 to 100 score in the product has this shape, so the UI draws one ruler. */
export interface Score {
  /** Whole number, always the sum of `lines[].earned`. */
  total: number;
  lines: ScoreLine[];
}

export interface CreatorIdentity {
  name: string;
  /** Without the leading "@". */
  handle: string;
}

export interface Transcript {
  id: string;
  title: string;
  text: string;
}

/**
 * What the creator wants to make next. Only `topic` is required. The writers
 * never invent the rest: a missing field becomes a [bracketed slot].
 */
export interface ContentBrief {
  topic: string;
  /** The promise or common belief being looked at: "one click plans your whole month". */
  claim?: string;
  /** What the creator really did: "I ran it for a pretend bakery". */
  did?: string;
  /** What happened: "30 posts, and 11 were the same tip in a different hat". */
  found?: string;
  /** Why the viewer should care. */
  stakes?: string;
  /** What the viewer should do now. */
  takeaway?: string;
}

/* ------------------------------------------------------------------ */
/* 1. voice-cloner                                                     */
/* ------------------------------------------------------------------ */

export interface VoiceInput {
  creator: CreatorIdentity;
  transcripts: Transcript[];
  overrides?: VoiceOverrides;
}

/** The creator always has the last word over what was measured. */
export interface VoiceOverrides {
  tone?: Partial<Record<ToneAxisId, number>>;
  avoidAdded?: string[];
  avoidRemoved?: string[];
  phrasesRemoved?: string[];
  niche?: string;
  audience?: string;
}

export type ToneAxisId = "casual" | "playful" | "blunt" | "skeptical" | "punchy";

export interface ToneAxis {
  id: ToneAxisId;
  label: string;
  /** Word for 0 and for 100, e.g. "Formal" and "Casual". */
  low: string;
  high: string;
  /** 0 to 100, measured from the transcripts. */
  measured: number;
  /** The creator's setting if there is one, otherwise the same as `measured`. */
  value: number;
  overridden: boolean;
  /** What was counted: "13 contractions and 3 asides in 368 words". */
  evidence: string;
}

export type PhraseRole = "opener" | "turn" | "verdict" | "closer" | "aside" | "other";

export interface SignaturePhrase {
  /** As the creator says it: "Here's the thing". */
  text: string;
  role: PhraseRole;
  /** How many of the transcripts contain it. */
  transcripts: number;
  count: number;
  /** The sentence it came from. */
  example: string;
}

export type AvoidSource = "mocked" | "never-used" | "creator";

export interface AvoidTerm {
  term: string;
  source: AvoidSource;
  /** "Maya quotes it to make fun of it in 'I let AI write my captions'." */
  reason: string;
}

export interface VocabularyTerm {
  word: string;
  count: number;
  /** `topic` words say what they talk about; `flavor` words say how. */
  kind: "topic" | "flavor";
}

export interface VoiceRhythm {
  avgWords: number;
  medianWords: number;
  /** Share of sentences with four words or fewer, 0 to 1. */
  shortShare: number;
  /** Share of sentences with more than eighteen words, 0 to 1. */
  longShare: number;
  questionShare: number;
  /** Words per sentence in the order spoken, first transcript only. */
  lengths: number[];
  /** "Short line, then the point. 4 in 10 sentences are four words or fewer." */
  pattern: string;
}

export interface VoiceHumor {
  present: boolean;
  /** "Dry comparisons that treat software like a coworker." */
  style: string;
  /** Direct quotes. */
  examples: string[];
}

export interface VoicePointOfView {
  person: "first" | "second" | "mixed" | "third";
  /** Share of first-person and second-person pronouns, 0 to 1, summing to 1 when any exist. */
  firstShare: number;
  secondShare: number;
  summary: string;
}

export interface VoiceNiche {
  /** Short label: "AI tools". Empty string when the transcripts don't settle on one. */
  label: string;
  /** Terms a stranger might search for. */
  keywords: string[];
  /** "people who run a small business", or null when nobody is named. */
  audience: string | null;
  audienceEvidence: string | null;
}

/**
 * A move the creator repeats, beyond set phrases. The writers can borrow the
 * move without copying the line.
 *
 * - `echo`: says a key word again on its own ("one prompt. One.")
 * - `either-or`: lands on a two-way question ("Fact or hype?")
 * - `comparison`: an unexpected likeness ("Like it has a blazer.")
 * - `command`: tells the viewer what to do ("Get a freezer bag.")
 * - `confession`: admits their own mistake ("I walked off once and we had toast.")
 * - `question`: asks the viewer something mid-way
 */
export interface VoiceHabit {
  id: "echo" | "either-or" | "comparison" | "command" | "confession" | "question";
  /** Plain words for the profile card: "Says the key word again on its own". */
  label: string;
  /** Direct quote. */
  example: string;
  /** How many transcripts it shows up in. */
  transcripts: number;
}

/** Something the creator stated about themselves that a draft may safely repeat. */
export interface VoiceFact {
  /** Ready to reuse: "41 AI tools tested this year". */
  text: string;
  number: string | null;
  kind: "count" | "result" | "time" | "credential";
  transcriptId: string;
  /** The sentence that proves it. */
  quote: string;
}

export type VoiceMarkKind = PhraseRole | "mocked" | "fact" | "audience" | "humor";

/** A pencil mark on a transcript, so every finding can be traced to the words. */
export interface VoiceMark extends Span {
  transcriptId: string;
  kind: VoiceMarkKind;
  note: string;
}

export interface VoiceProfile {
  creator: CreatorIdentity;
  sources: { transcripts: number; words: number; sentences: number };
  confidence: {
    level: "low" | "medium" | "high";
    /** One sentence on what would make it better: "Add one more transcript to confirm the closers." */
    reason: string;
  };
  /** Always all five axes, always in the same order. */
  tone: ToneAxis[];
  rhythm: VoiceRhythm;
  vocabulary: VocabularyTerm[];
  /** Strongest first. */
  phrases: SignaturePhrase[];
  /** Most frequent first. */
  habits: VoiceHabit[];
  humor: VoiceHumor;
  pov: VoicePointOfView;
  avoid: AvoidTerm[];
  niche: VoiceNiche;
  facts: VoiceFact[];
  marks: VoiceMark[];
}

/* ------------------------------------------------------------------ */
/* 2. bio-auditor-0-to-100                                             */
/* ------------------------------------------------------------------ */

export interface BioInput {
  /** The bold "name" field above the bio. Instagram searches it. */
  displayName: string;
  handle: string;
  bio: string;
  /** Link text as shown on the profile, if any. */
  link: string;
}

export interface BioAuditInput {
  bio: BioInput;
  voice?: VoiceProfile;
  variant?: number;
}

export interface BioVersion {
  id: string;
  /** What this version leads with: "Leads with proof". */
  angle: string;
  bio: BioInput;
  score: Score;
  chars: number;
}

export interface BioFix {
  /** Id of the rubric line it repairs. */
  line: string;
  problem: string;
  fix: string;
  /** Points the best rewrite gains on this line. */
  gain: number;
}

/** A pencil mark on the current bio. */
export interface BioMark extends Span {
  /** `cut` is struck through, `fix` is underlined, `keep` is left alone and praised. */
  kind: "cut" | "fix" | "keep";
  note: string;
}

export interface BioAudit {
  before: BioVersion;
  /** In reading order, never overlapping. Offsets into `before.bio.bio`. */
  marks: BioMark[];
  /** Best rewrite first. Every one is scored by the same function as `before`. */
  rewrites: BioVersion[];
  /** Biggest gain first. */
  fixes: BioFix[];
}

/* ------------------------------------------------------------------ */
/* 3. hook-scorer                                                      */
/* ------------------------------------------------------------------ */

export interface HookInput {
  voice: VoiceProfile;
  brief: ContentBrief;
  /** The creator's own hooks, scored next to the generated ones. */
  candidates?: string[];
  /** How many to generate. Default 3. */
  count?: number;
  variant?: number;
}

export interface Hook {
  id: string;
  text: string;
  origin: "drafted" | "yours";
  /** Id from `HOOK_FORMULAS`. */
  formula: string;
  score: Score;
  /** 1 is best. */
  rank: number;
  words: number;
  seconds: number;
  /** The single change that would add the most points, or null when there isn't one. */
  fix: string | null;
}

export interface HookReport {
  /** Sorted by rank. */
  hooks: Hook[];
  /** Why the winner won, in one sentence. */
  verdict: string;
}

/* ------------------------------------------------------------------ */
/* 4. reel-scriptwriter                                                */
/* ------------------------------------------------------------------ */

export type BeatRole =
  | "hook"
  | "setup"
  | "test"
  | "turn"
  | "proof"
  | "verdict"
  | "takeaway"
  | "cta";

export type ReelSeconds = 15 | 30 | 45 | 60;

export interface ReelInput {
  voice: VoiceProfile;
  brief: ContentBrief;
  /** The hook the creator picked in the Hook Lab. */
  hook?: string;
  seconds: ReelSeconds;
  variant?: number;
}

export interface ReelBeat {
  id: string;
  role: BeatRole;
  label: string;
  /** Seconds from the start. Beats touch: each `start` equals the last `end`. */
  start: number;
  end: number;
  spoken: string;
  /** Seven words or fewer. */
  onScreen: string;
  /** What to film: "Face to camera, laptop open". */
  shot: string;
}

export interface ReelScript {
  id: string;
  title: string;
  beats: ReelBeat[];
  /** Estimated spoken length at `WORDS_PER_MINUTE`. */
  seconds: number;
  targetSeconds: ReelSeconds;
  words: number;
  caption: string;
  hashtags: string[];
  /** Which phrases from the profile were used, so the creator can check them. */
  usedPhrases: string[];
  /** Things worth a look before filming. */
  notes: string[];
}

/* ------------------------------------------------------------------ */
/* 5. niche-series-finder                                              */
/* ------------------------------------------------------------------ */

export interface SeriesInput {
  voice: VoiceProfile;
  transcripts: Transcript[];
  /** What others in the niche are posting, to steer away from it. */
  competitorPosts?: CompetitorPost[];
  variant?: number;
}

export interface SeriesIdea {
  id: string;
  name: string;
  /** One sentence a viewer would understand. */
  premise: string;
  /** Id from `SERIES_FORMATS`. */
  format: string;
  /** Why it suits this creator, pointing at their own words. */
  rationale: string;
  /** Direct quotes that back up the rationale. */
  evidence: string[];
  /** The repeatable shape: "Claim, test, verdict". */
  recipe: string[];
  episodes: string[];
  hook: string;
  /** "Weekly", "Twice a month". */
  cadence: string;
  effort: "Low" | "Medium" | "High";
  /** 0 to 100, how well it fits the voice and niche. */
  fit: number;
}

export interface SeriesReport {
  niche: string;
  ideas: SeriesIdea[];
}

/* ------------------------------------------------------------------ */
/* 6. de-ai-humanizer                                                  */
/* ------------------------------------------------------------------ */

export type TellCategory =
  | "buzzword"
  | "hype"
  | "stock-phrase"
  | "throat-clearing"
  | "contrast-pivot"
  | "rule-of-three"
  | "em-dash"
  | "sign-off"
  | "emoji-bullets"
  | "avoid-list";

export interface TellFlag extends Span {
  id: string;
  /** Exactly the flagged characters. */
  text: string;
  category: TellCategory;
  severity: "strong" | "mild";
  reason: string;
  /** What it became, or null when it was cut. */
  replacement: string | null;
}

/** A stretch of the rewritten text that differs from the original. */
export interface HumanizeChange extends Span {
  flagIds: string[];
}

export interface HumanizeInput {
  text: string;
  voice?: VoiceProfile;
}

export interface HumanizeReport {
  id: string;
  before: { text: string; words: number; flags: TellFlag[] };
  after: { text: string; words: number; changes: HumanizeChange[] };
  /** 0 to 100, estimate. 100 means none of the known tells are present. */
  naturalness: { before: number; after: number };
  /** "7 phrases changed, 23 words cut." */
  summary: string;
  /** Things the rules could not fix alone, such as a vague claim that needs a fact. */
  needsYou: string[];
}

/* ------------------------------------------------------------------ */
/* 7. comment-reply-drafter and 8. dm-reply-drafter                    */
/* ------------------------------------------------------------------ */

export type CommentIntent =
  | "question"
  | "request"
  | "praise"
  | "story"
  | "joke"
  | "tag"
  | "pushback"
  | "criticism"
  | "sensitive"
  | "spam"
  | "other";

export interface CommentItem {
  id: string;
  author: string;
  text: string;
  /** "2h", "3d". Display only. */
  age?: string;
  likes?: number;
}

/**
 * `reply`: here is a draft. `your-call`: read it yourself first, a draft is
 * offered but a person has to decide. `leave`: no reply is the better reply.
 */
export type ReplyAdvice = "reply" | "your-call" | "leave";

export interface ReplyDraft<Intent extends string> {
  id: string;
  /** Id of the comment or message it answers. */
  sourceId: string;
  intent: Intent;
  /** How sure the classifier is. */
  confidence: "low" | "medium" | "high";
  advice: ReplyAdvice;
  /** Empty when the advice is to leave it. */
  reply: string;
  /** One or two other ways to say it. */
  alternates: string[];
  /** Words in the message that decided the intent. */
  signals: string[];
  /** One sentence of context for the creator, never for the sender. */
  note: string;
}

export interface CommentInput {
  voice: VoiceProfile;
  comments: CommentItem[];
  /** The reel the comments are on, so replies can refer to it. */
  post?: { title: string; text: string };
  variant?: number;
}

export interface CommentReport {
  drafts: ReplyDraft<CommentIntent>[];
  counts: Partial<Record<CommentIntent, number>>;
}

export type DmIntent =
  | "collab"
  | "lead"
  | "question"
  | "support"
  | "fan"
  | "sensitive"
  | "spam"
  | "other";

export interface DmItem {
  id: string;
  from: string;
  text: string;
  age?: string;
}

export interface DmDraft extends ReplyDraft<DmIntent> {
  /** Reasons to be careful: "Asks you to log in on another site". */
  redFlags: string[];
  /** What to find out or decide before replying. */
  checklist: string[];
}

export interface DmInput {
  voice: VoiceProfile;
  messages: DmItem[];
  variant?: number;
}

export interface DmReport {
  drafts: DmDraft[];
  counts: Partial<Record<DmIntent, number>>;
}

/* ------------------------------------------------------------------ */
/* 9. carousel-architect                                               */
/* ------------------------------------------------------------------ */

export interface CarouselInput {
  voice: VoiceProfile;
  brief: ContentBrief;
  /** Total slides including hook and CTA, 5 to 10. */
  slides: number;
  hook?: string;
  variant?: number;
}

export type SlideRole = "hook" | "value" | "proof" | "recap" | "cta";

export interface CarouselSlide {
  id: string;
  number: number;
  role: SlideRole;
  headline: string;
  body: string;
  /** What to put behind or beside the words. */
  visual: string;
  /** Why someone swipes to the next one. Empty on the last slide. */
  swipeReason: string;
}

export interface CarouselPlan {
  id: string;
  title: string;
  slides: CarouselSlide[];
  caption: string;
  notes: string[];
}

/* ------------------------------------------------------------------ */
/* 10. competitor-teardown                                             */
/* ------------------------------------------------------------------ */

export interface CompetitorPost {
  id: string;
  account: string;
  kind: "caption" | "transcript";
  text: string;
}

export interface TeardownInput {
  posts: CompetitorPost[];
  voice?: VoiceProfile;
}

export interface TeardownPost {
  postId: string;
  account: string;
  hook: string;
  /** Id from `HOOK_FORMULAS`. */
  formula: string;
  hookScore: Score;
  /** Id from `POST_FORMATS`. */
  format: string;
  /** The shape in plain steps: "Claim, five tools, comment-for-link". */
  structure: string[];
  cta: string | null;
  words: number;
  tells: number;
}

export interface TeardownPattern {
  label: string;
  /** How many of the posts do it. */
  count: number;
  of: number;
  example: string;
}

export interface TeardownGap {
  id: string;
  title: string;
  /** What is missing, with the count that shows it. */
  evidence: string;
  /** What this creator could make instead. */
  idea: string;
}

export interface TeardownReport {
  posts: TeardownPost[];
  patterns: TeardownPattern[];
  gaps: TeardownGap[];
  /** Lines and moves to leave alone, so a teardown never turns into copying. */
  doNotCopy: string[];
}

/* ------------------------------------------------------------------ */
/* 11. retention-editor                                                */
/* ------------------------------------------------------------------ */

export interface RetentionInput {
  script: string;
  voice?: VoiceProfile;
}

export interface RetentionIssue {
  /** Id from `RETENTION_ISSUES`. */
  id: string;
  label: string;
  fix: string;
}

export interface RetentionLine extends Span {
  id: string;
  text: string;
  startSecond: number;
  endSecond: number;
  /** Estimated share of viewers still watching when the line ends, 0 to 1. */
  holding: number;
  issues: RetentionIssue[];
}

export interface RetentionPass {
  text: string;
  lines: RetentionLine[];
  seconds: number;
  words: number;
  /** Estimated share who reach the end, 0 to 1. A model, not a measurement. */
  watchThrough: number;
}

export interface RetentionCut {
  /** Id of the line in `before`. */
  lineId: string;
  before: string;
  /** Empty string when the line was cut whole. */
  after: string;
  reason: string;
  secondsSaved: number;
}

export interface RetentionReport {
  id: string;
  before: RetentionPass;
  after: RetentionPass;
  cuts: RetentionCut[];
  summary: string;
}

/* ------------------------------------------------------------------ */
/* 12. cta-bridge-builder                                              */
/* ------------------------------------------------------------------ */

export type CtaGoal = "save" | "share" | "comment" | "follow" | "link" | "lead";

export interface CtaInput {
  voice: VoiceProfile;
  /** The script or caption the CTA has to grow out of. */
  content: string;
  goal: CtaGoal;
  /** What is on the other side of the ask: "my free prompt checklist". */
  offer?: string;
  variant?: number;
}

export interface CtaOption {
  id: string;
  /** The sentence that carries the content into the ask. */
  bridge: string;
  ask: string;
  /** Bridge and ask together, ready to read aloud. */
  full: string;
  /** Words from the content the bridge picks up. */
  anchor: string;
  why: string;
  score: Score;
}

export interface CtaReport {
  /** The bolted-on ask already in the content, if there is one. */
  bolted: { text: string; score: Score } | null;
  options: CtaOption[];
}

/* ------------------------------------------------------------------ */
/* 13. content-calendar-planner                                        */
/* ------------------------------------------------------------------ */

export type CalendarGoal = "reach" | "trust" | "community" | "leads";
export type CalendarFormat = "reel" | "carousel" | "story" | "photo";

export interface CalendarInput {
  voice: VoiceProfile;
  series: SeriesIdea[];
  weeks: 2 | 3 | 4;
  /** 2 to 7. */
  postsPerWeek: number;
  /** Local calendar date, "YYYY-MM-DD". */
  startDate: string;
  /** What this stretch is mostly for. */
  focus: CalendarGoal;
  variant?: number;
}

export interface CalendarEntry {
  id: string;
  /** "YYYY-MM-DD". */
  date: string;
  /** "Mon". */
  weekday: string;
  week: number;
  format: CalendarFormat;
  goal: CalendarGoal;
  /** Name of the series, or null for a one-off. */
  series: string | null;
  title: string;
  hook: string;
  /** The skill to run next to turn this idea into a draft. */
  nextSkill: SkillId;
  note: string;
}

export interface CalendarPlan {
  id: string;
  entries: CalendarEntry[];
  formats: Partial<Record<CalendarFormat, number>>;
  goals: Partial<Record<CalendarGoal, number>>;
  /** Honest cautions: "Five reels a week is a lot to film. Batch Tuesdays." */
  notes: string[];
}

/* ------------------------------------------------------------------ */
/* Everything at once, for exports, reports and the API                */
/* ------------------------------------------------------------------ */

export interface StudioOutputs {
  voice: VoiceProfile;
  bio: BioAudit;
  hooks: HookReport;
  reel: ReelScript;
  series: SeriesReport;
  humanize: HumanizeReport;
  comments: CommentReport;
  dms: DmReport;
  carousel: CarouselPlan;
  teardown: TeardownReport;
  retention: RetentionReport;
  cta: CtaReport;
  calendar: CalendarPlan;
}
