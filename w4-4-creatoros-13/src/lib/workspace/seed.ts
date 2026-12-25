import { MIN_TRANSCRIPTS } from "@/lib/engine/rubrics";
import { SEEDS } from "@/lib/fixtures";
import type { CreatorSeed, CreatorWorkspace, StudioState } from "./types";

/**
 * The calendar needs a first day. The server and the first browser render both
 * use this fixed Monday so they match; once the page is live, `hydrate()` moves
 * it to the coming Monday unless the creator has picked their own date.
 */
export const PLACEHOLDER_START_DATE = "2027-01-04";

export function workspaceFromSeed(seed: CreatorSeed): CreatorWorkspace {
  // The demo state is edited in place by the store, so it needs its own copy.
  const copy = structuredClone(seed);
  return {
    id: copy.id,
    isDemo: true,
    label: copy.label,
    about: copy.about,
    creator: copy.creator,
    transcripts: copy.transcripts,
    selectedTranscripts: copy.transcripts.slice(0, MIN_TRANSCRIPTS).map((item) => item.id),
    voiceOverrides: {},
    voiceLocked: false,
    bio: copy.bio,
    brief: copy.brief,
    hookCandidates: copy.hookCandidates,
    chosenHook: null,
    reelSeconds: 45,
    humanizeText: copy.roughDraft,
    latestReelId: copy.latestReelId,
    comments: copy.comments,
    dms: copy.dms,
    carouselSlides: 7,
    competitorPosts: copy.competitorPosts,
    retentionScript: copy.roughScript,
    cta: { content: copy.roughScript, goal: copy.cta.goal, offer: copy.cta.offer },
    calendar: { ...copy.calendar, startDate: PLACEHOLDER_START_DATE },
    variants: {},
    statuses: {},
    edits: {},
    slotValues: {},
  };
}

/** An empty workspace for someone's own content. */
export function blankWorkspace(id: string, name = "", handle = ""): CreatorWorkspace {
  return {
    id,
    isDemo: false,
    label: name || "My content",
    about: "",
    creator: { name, handle },
    transcripts: Array.from({ length: MIN_TRANSCRIPTS }, (_, index) => ({
      id: `${id}-t${index + 1}`,
      title: `Reel ${index + 1}`,
      text: "",
    })),
    selectedTranscripts: Array.from({ length: MIN_TRANSCRIPTS }, (_, index) => `${id}-t${index + 1}`),
    voiceOverrides: {},
    voiceLocked: false,
    bio: { displayName: name, handle, bio: "", link: "" },
    brief: { topic: "" },
    hookCandidates: [],
    chosenHook: null,
    reelSeconds: 45,
    humanizeText: "",
    latestReelId: null,
    comments: [],
    dms: [],
    carouselSlides: 7,
    competitorPosts: [],
    retentionScript: "",
    cta: { content: "", goal: "save", offer: "" },
    calendar: { weeks: 2, postsPerWeek: 3, startDate: PLACEHOLDER_START_DATE, focus: "trust" },
    variants: {},
    statuses: {},
    edits: {},
    slotValues: {},
  };
}

export function initialState(): StudioState {
  const workspaces = SEEDS.map(workspaceFromSeed);
  return {
    version: 1,
    activeId: workspaces[0]!.id,
    order: workspaces.map((item) => item.id),
    creators: Object.fromEntries(workspaces.map((item) => [item.id, item])),
  };
}
