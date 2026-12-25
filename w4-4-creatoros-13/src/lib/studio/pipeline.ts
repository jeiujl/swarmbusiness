import { isPromise, type MaybePromise, type SkillEngine, type SyncSkillEngine } from "@/lib/engine/adapter";
import type { SkillId, SkillInput, SkillOutput, StudioOutputs, Transcript } from "@/lib/engine/types";
import type { CreatorWorkspace } from "@/lib/workspace/types";

/**
 * How the thirteen skills feed each other. This is the only place that turns a
 * workspace into skill inputs, so the studio pages, the exports, the reports
 * and the API always agree.
 *
 *   voice ─┬─ bio
 *          ├─ hooks ── reel
 *          ├─ series ─ calendar
 *          ├─ de-ai, comments, DMs, retention, CTA
 *          ├─ carousel (uses the chosen hook)
 *          └─ teardown
 */
export interface StudioRun {
  /** Runs a skill the first time it is asked for, then remembers the answer. */
  get<K extends SkillId>(skill: K): MaybePromise<SkillOutput<K>>;
}

export function selectedTranscripts(workspace: CreatorWorkspace): Transcript[] {
  return workspace.transcripts.filter(
    (item) => workspace.selectedTranscripts.includes(item.id) && item.text.trim() !== "",
  );
}

function then<A, B>(value: MaybePromise<A>, next: (value: A) => MaybePromise<B>): MaybePromise<B> {
  return isPromise(value) ? value.then(next) : next(value);
}

export function createRun(workspace: CreatorWorkspace, engine: SkillEngine): StudioRun {
  const cache = new Map<SkillId, MaybePromise<unknown>>();
  const variant = (skill: SkillId) => workspace.variants[skill] ?? 0;

  /** One recipe per skill: what it needs, and in what order. */
  const recipes: { [K in SkillId]: () => MaybePromise<SkillOutput<K>> } = {
    "voice-cloner": () =>
      engine.run("voice-cloner", {
        creator: workspace.creator,
        transcripts: selectedTranscripts(workspace),
        overrides: workspace.voiceOverrides,
      }),
    "bio-auditor-0-to-100": () =>
      withVoice("bio-auditor-0-to-100", (voice) => ({
        bio: workspace.bio,
        voice,
        variant: variant("bio-auditor-0-to-100"),
      })),
    "hook-scorer": () =>
      withVoice("hook-scorer", (voice) => ({
        voice,
        brief: workspace.brief,
        candidates: workspace.hookCandidates.filter((hook) => hook.trim() !== ""),
        count: 3,
        variant: variant("hook-scorer"),
      })),
    "reel-scriptwriter": () =>
      then(chosenHook(), (hook) =>
        withVoice("reel-scriptwriter", (voice) => ({
          voice,
          brief: workspace.brief,
          hook,
          seconds: workspace.reelSeconds,
          variant: variant("reel-scriptwriter"),
        })),
      ),
    "niche-series-finder": () =>
      withVoice("niche-series-finder", (voice) => ({
        voice,
        transcripts: selectedTranscripts(workspace),
        competitorPosts: workspace.competitorPosts,
        variant: variant("niche-series-finder"),
      })),
    "de-ai-humanizer": () =>
      withVoice("de-ai-humanizer", (voice) => ({ text: workspace.humanizeText, voice })),
    "comment-reply-drafter": () =>
      withVoice("comment-reply-drafter", (voice) => {
        const reel = workspace.transcripts.find((item) => item.id === workspace.latestReelId);
        return {
          voice,
          comments: workspace.comments,
          post: reel && { title: reel.title, text: reel.text },
          variant: variant("comment-reply-drafter"),
        };
      }),
    "dm-reply-drafter": () =>
      withVoice("dm-reply-drafter", (voice) => ({
        voice,
        messages: workspace.dms,
        variant: variant("dm-reply-drafter"),
      })),
    "carousel-architect": () =>
      then(chosenHook(), (hook) =>
        withVoice("carousel-architect", (voice) => ({
          voice,
          brief: workspace.brief,
          hook,
          slides: workspace.carouselSlides,
          variant: variant("carousel-architect"),
        })),
      ),
    "competitor-teardown": () =>
      withVoice("competitor-teardown", (voice) => ({ posts: workspace.competitorPosts, voice })),
    "retention-editor": () =>
      withVoice("retention-editor", (voice) => ({ script: workspace.retentionScript, voice })),
    "cta-bridge-builder": () =>
      withVoice("cta-bridge-builder", (voice) => ({
        voice,
        content: workspace.cta.content,
        goal: workspace.cta.goal,
        offer: workspace.cta.offer,
        variant: variant("cta-bridge-builder"),
      })),
    "content-calendar-planner": () =>
      then(get("niche-series-finder"), (series) =>
        withVoice("content-calendar-planner", (voice) => ({
          voice,
          series: series.ideas,
          ...workspace.calendar,
          variant: variant("content-calendar-planner"),
        })),
      ),
  };

  function get<K extends SkillId>(skill: K): MaybePromise<SkillOutput<K>> {
    if (!cache.has(skill)) cache.set(skill, recipes[skill]());
    return cache.get(skill) as MaybePromise<SkillOutput<K>>;
  }

  function withVoice<K extends SkillId>(
    skill: K,
    build: (voice: SkillOutput<"voice-cloner">) => SkillInput<K>,
  ): MaybePromise<SkillOutput<K>> {
    return then(get("voice-cloner"), (voice) => engine.run(skill, build(voice)));
  }

  /** The hook the creator picked, or the top-ranked one. */
  function chosenHook(): MaybePromise<string | undefined> {
    if (workspace.chosenHook) return workspace.chosenHook;
    return then(get("hook-scorer"), (report) => report.hooks[0]?.text);
  }

  return { get };
}

const OUTPUT_KEYS = {
  voice: "voice-cloner",
  bio: "bio-auditor-0-to-100",
  hooks: "hook-scorer",
  reel: "reel-scriptwriter",
  series: "niche-series-finder",
  humanize: "de-ai-humanizer",
  comments: "comment-reply-drafter",
  dms: "dm-reply-drafter",
  carousel: "carousel-architect",
  teardown: "competitor-teardown",
  retention: "retention-editor",
  cta: "cta-bridge-builder",
  calendar: "content-calendar-planner",
} as const satisfies Record<keyof StudioOutputs, SkillId>;

/** Runs all thirteen. Synchronous with the rules engine, a promise with an LLM. */
export function runAll(workspace: CreatorWorkspace, engine: SyncSkillEngine): StudioOutputs;
export function runAll(workspace: CreatorWorkspace, engine: SkillEngine): MaybePromise<StudioOutputs>;
export function runAll(workspace: CreatorWorkspace, engine: SkillEngine): MaybePromise<StudioOutputs> {
  const run = createRun(workspace, engine);
  const entries = Object.entries(OUTPUT_KEYS).map(([key, skill]) => [key, run.get(skill)] as const);
  if (entries.some(([, value]) => isPromise(value))) {
    return Promise.all(entries.map(async ([key, value]) => [key, await value] as const)).then(
      (settled) => Object.fromEntries(settled) as unknown as StudioOutputs,
    );
  }
  return Object.fromEntries(entries) as unknown as StudioOutputs;
}
