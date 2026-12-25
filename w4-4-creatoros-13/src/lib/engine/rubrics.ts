import type {
  BeatRole,
  CalendarFormat,
  CalendarGoal,
  CommentIntent,
  CtaGoal,
  DmIntent,
  ToneAxisId,
} from "./types";

/**
 * The published scoring rules. The same numbers appear in the SKILL.md files,
 * and `tests/unit/skills-parity.test.ts` fails if the two ever disagree.
 *
 * If a score looks wrong, fix the check or the sample text. Never bend a
 * weight to make one example land on a number.
 */

export interface RubricCheck {
  id: string;
  label: string;
  max: number;
}

export interface RubricLine {
  id: string;
  label: string;
  max: number;
  /** The question a stranger would ask. */
  question: string;
  checks: readonly RubricCheck[];
}

export type Rubric = readonly RubricLine[];

/* ---------------------------- Bio, 0 to 100 ---------------------------- */

export const BIO_RUBRIC = [
  {
    id: "clarity",
    label: "Clarity",
    max: 20,
    question: "Can a stranger say what you do after one read?",
    checks: [
      { id: "says-what", label: "Says what you do in the first 60 characters", max: 6 },
      { id: "fits", label: "Fits in 150 characters", max: 5 },
      { id: "no-filler", label: "No vague filler", max: 5 },
      { id: "scannable", label: "Easy to scan, no emoji pile-up", max: 4 },
    ],
  },
  {
    id: "niche",
    label: "Niche",
    max: 20,
    question: "Is it about one thing?",
    checks: [
      { id: "topic", label: "Names a topic", max: 8 },
      { id: "narrowed", label: "Narrows it to an angle", max: 7 },
      { id: "one-lane", label: "Stays in one lane", max: 5 },
    ],
  },
  {
    id: "proof",
    label: "Proof",
    max: 20,
    question: "Why should anyone believe you?",
    checks: [
      { id: "number", label: "A number attached to a real thing", max: 10 },
      { id: "result", label: "A result or credential", max: 6 },
      { id: "checkable", label: "Something a visitor could check", max: 4 },
    ],
  },
  {
    id: "audience",
    label: "Audience",
    max: 15,
    question: "Who is it for?",
    checks: [
      { id: "who", label: "Names who it is for", max: 9 },
      { id: "gets", label: "Says what they get", max: 6 },
    ],
  },
  {
    id: "cta",
    label: "Call to action",
    max: 15,
    question: "What should they do next?",
    checks: [
      { id: "verb", label: "One clear action", max: 7 },
      { id: "benefit", label: "Says what they get for it", max: 5 },
      { id: "single", label: "A single ask that points somewhere", max: 3 },
    ],
  },
  {
    id: "keywords",
    label: "Keywords",
    max: 10,
    question: "Would search find you?",
    checks: [
      { id: "terms", label: "Uses words people search for", max: 6 },
      { id: "name-field", label: "A keyword in the name field", max: 4 },
    ],
  },
] as const satisfies Rubric;

/* ---------------------------- Hook, 0 to 100 --------------------------- */

export const HOOK_RUBRIC = [
  {
    id: "curiosity",
    label: "Curiosity",
    max: 25,
    question: "Does it open a loop the viewer wants closed?",
    checks: [
      { id: "open-loop", label: "Raises a question it doesn't answer", max: 10 },
      { id: "tension", label: "Puts two things in tension", max: 8 },
      { id: "holds-back", label: "Keeps the result for later", max: 7 },
    ],
  },
  {
    id: "specificity",
    label: "Specificity",
    max: 20,
    question: "Could only this reel open this way?",
    checks: [
      { id: "number", label: "Uses a real number", max: 7 },
      { id: "named-thing", label: "Names the thing", max: 8 },
      { id: "concrete", label: "Concrete words, no vague ones", max: 5 },
    ],
  },
  {
    id: "stakes",
    label: "Stakes",
    max: 20,
    question: "What does the viewer win or lose?",
    checks: [
      { id: "for-whom", label: "Shows who it affects", max: 8 },
      { id: "consequence", label: "Names a cost or a gain", max: 12 },
    ],
  },
  {
    id: "clarity",
    label: "Clarity",
    max: 20,
    question: "Does it land on one listen?",
    checks: [
      { id: "short", label: "Can be said in about four seconds", max: 8 },
      { id: "one-idea", label: "One idea", max: 6 },
      { id: "plain", label: "Plain words", max: 6 },
    ],
  },
  {
    id: "voice",
    label: "Voice match",
    max: 15,
    question: "Would this creator say it out loud?",
    checks: [
      { id: "phrase", label: "Uses one of their own phrases", max: 5 },
      { id: "rhythm", label: "Matches their sentence length", max: 5 },
      { id: "avoid", label: "Nothing from their avoid list", max: 5 },
    ],
  },
] as const satisfies Rubric;

/* ---------------------------- CTA, 0 to 100 ---------------------------- */

export const CTA_RUBRIC = [
  {
    id: "continuity",
    label: "Continuity",
    max: 35,
    question: "Does the ask grow out of what was just said?",
    checks: [
      { id: "picks-up", label: "Picks up words from the content", max: 20 },
      { id: "no-gear-change", label: "No gear change into selling", max: 15 },
    ],
  },
  {
    id: "reason",
    label: "Reason",
    max: 25,
    question: "Why would the viewer want to?",
    checks: [
      { id: "benefit", label: "Says what they get", max: 15 },
      { id: "moment", label: "Says when they'll need it", max: 10 },
    ],
  },
  {
    id: "single-ask",
    label: "One ask",
    max: 20,
    question: "Is there exactly one thing to do?",
    checks: [
      { id: "one-action", label: "One action", max: 12 },
      { id: "easy", label: "Takes under five seconds", max: 8 },
    ],
  },
  {
    id: "voice",
    label: "Voice match",
    max: 20,
    question: "Would this creator say it out loud?",
    checks: [
      { id: "sounds-like", label: "Sounds like them", max: 12 },
      { id: "no-tells", label: "No stock phrases", max: 8 },
    ],
  },
] as const satisfies Rubric;

/* ---------------------------- Limits and pace -------------------------- */

/** Instagram's bio limit. */
export const BIO_MAX_CHARS = 150;
/** Speaking pace used for every timing in the product. An estimate. */
export const WORDS_PER_MINUTE = 160;
/** On-screen text longer than this can't be read before the cut. */
export const ON_SCREEN_MAX_WORDS = 7;
/** More than one em dash in this many words reads as machine-made. */
export const EM_DASH_WORDS_PER_USE = 90;
/** The voice profile asks for at least this many transcripts. */
export const MIN_TRANSCRIPTS = 3;

/* ---------------------------- Vocabularies ----------------------------- */

export const TONE_AXES: readonly {
  id: ToneAxisId;
  label: string;
  low: string;
  high: string;
}[] = [
  { id: "casual", label: "Casual", low: "Formal", high: "Casual" },
  { id: "playful", label: "Playful", low: "Straight", high: "Playful" },
  { id: "blunt", label: "Blunt", low: "Gentle", high: "Blunt" },
  { id: "skeptical", label: "Skeptical", low: "Believing", high: "Skeptical" },
  { id: "punchy", label: "Punchy", low: "Flowing", high: "Punchy" },
];

/** Opening moves. The Hook Lab writes with them, the teardown spots them. */
export const HOOK_FORMULAS = [
  { id: "claim-on-trial", label: "Claim on trial", shape: "It says it can do X. I checked." },
  { id: "number-result", label: "Number and result", shape: "I did X, N times. Here is what broke." },
  { id: "costly-mistake", label: "Costly mistake", shape: "This one habit is costing you X." },
  { id: "contrarian", label: "Against the grain", shape: "Everyone says X. I'd skip it." },
  { id: "direct-question", label: "Direct question", shape: "Would you X if you knew Y?" },
  { id: "callout", label: "Callout", shape: "If you are X, stop scrolling for a second." },
  { id: "story-drop", label: "Mid-story drop", shape: "So the client opens the email and goes quiet." },
  { id: "list", label: "List", shape: "N things that do X." },
  { id: "secret", label: "Secret or shortcut", shape: "Nobody is telling you about X." },
  { id: "command", label: "Command", shape: "Stop doing X." },
] as const;

export type HookFormulaId = (typeof HOOK_FORMULAS)[number]["id"];

export const SERIES_FORMATS = [
  { id: "verdict", label: "Put it on trial" },
  { id: "field-test", label: "Field test" },
  { id: "answer-a-comment", label: "Answer a comment" },
  { id: "before-after", label: "Before and after" },
  { id: "small-fix", label: "One small fix" },
  { id: "myth", label: "Myth check" },
  { id: "diary", label: "Diary" },
  { id: "teach-one-thing", label: "Teach one thing" },
] as const;

export type SeriesFormatId = (typeof SERIES_FORMATS)[number]["id"];

export const POST_FORMATS = [
  { id: "talking-head", label: "Talking to camera" },
  { id: "listicle", label: "List" },
  { id: "tutorial", label: "Step by step" },
  { id: "story", label: "Story" },
  { id: "demo", label: "Demo or test" },
  { id: "hot-take", label: "Hot take" },
  { id: "comment-bait", label: "Comment for the link" },
  { id: "promo", label: "Promotion" },
] as const;

export type PostFormatId = (typeof POST_FORMATS)[number]["id"];

export const BEAT_LABELS: Record<BeatRole, string> = {
  hook: "Hook",
  setup: "Setup",
  test: "The test",
  turn: "The turn",
  proof: "Proof",
  verdict: "Verdict",
  takeaway: "Takeaway",
  cta: "Call to action",
};

/** Why people swipe away. The retention editor flags these and nothing else. */
export const RETENTION_ISSUES = [
  { id: "slow-open", label: "Slow open", fix: "Start on the claim, not the greeting." },
  { id: "long-line", label: "Too long for one breath", fix: "Split it or cut the middle." },
  { id: "filler", label: "Filler", fix: "Cut it. Nothing is lost." },
  { id: "repeat", label: "Already said", fix: "Keep the better of the two." },
  { id: "late-payoff", label: "Payoff comes late", fix: "Move the first result up." },
  { id: "flat-stretch", label: "No change for a while", fix: "Add a turn, a number or a cut." },
  { id: "abstract", label: "Nothing to picture", fix: "Swap in the thing itself." },
  { id: "long-goodbye", label: "Long goodbye", fix: "End on the ask." },
] as const;

export type RetentionIssueId = (typeof RETENTION_ISSUES)[number]["id"];

export const COMMENT_INTENTS: Record<CommentIntent, { label: string; handling: string }> = {
  question: { label: "Question", handling: "Answer it in the first sentence." },
  request: { label: "Request", handling: "Say yes, no or maybe. Never promise a date." },
  praise: { label: "Praise", handling: "Thank them for the specific thing they noticed." },
  story: { label: "Their story", handling: "Respond to what happened before anything else." },
  joke: { label: "Joke", handling: "Play along in one line." },
  tag: { label: "Tagging a friend", handling: "Say hello to both, keep it light." },
  pushback: { label: "Pushback", handling: "Grant what's true, hold what you tested." },
  criticism: { label: "Criticism", handling: "Take the useful part, skip the argument." },
  sensitive: { label: "Sensitive", handling: "Slow down. A person should write this one." },
  spam: { label: "Spam", handling: "Leave it. Don't reply, don't click." },
  other: { label: "Other", handling: "Reply if it moves the conversation." },
};

export const DM_INTENTS: Record<DmIntent, { label: string; handling: string }> = {
  collab: { label: "Collab", handling: "Ask for the brief, the budget and the usage rights before any yes." },
  lead: { label: "Lead", handling: "Answer the need, ask one question that qualifies it." },
  question: { label: "Question", handling: "Answer it, or say when you can." },
  support: { label: "Support", handling: "Say sorry once, then what happens next." },
  fan: { label: "Fan", handling: "Be a person. No pitch." },
  sensitive: { label: "Sensitive", handling: "Slow down. A person should write this one." },
  spam: { label: "Spam", handling: "Don't reply, don't click. Report it yourself if you want to." },
  other: { label: "Other", handling: "Ask what they need." },
};

export const CTA_GOALS: Record<CtaGoal, { label: string; verb: string }> = {
  save: { label: "Save", verb: "Save this" },
  share: { label: "Share", verb: "Send this" },
  comment: { label: "Comment", verb: "Tell me" },
  follow: { label: "Follow", verb: "Follow" },
  link: { label: "Link in bio", verb: "Tap the link" },
  lead: { label: "Message me", verb: "Message me" },
};

export const CALENDAR_GOALS: Record<CalendarGoal, { label: string; means: string }> = {
  reach: { label: "Reach", means: "New people see you" },
  trust: { label: "Trust", means: "People believe you" },
  community: { label: "Community", means: "People talk back" },
  leads: { label: "Leads", means: "People ask to buy" },
};

export const CALENDAR_FORMATS: Record<CalendarFormat, string> = {
  reel: "Reel",
  carousel: "Carousel",
  story: "Story",
  photo: "Photo",
};
