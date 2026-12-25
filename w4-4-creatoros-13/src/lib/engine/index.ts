import { createRulesEngine } from "./adapter";
import { auditBio } from "./skills/bio-auditor";
import { planCalendar } from "./skills/calendar";
import { planCarousel } from "./skills/carousel";
import { draftCommentReplies } from "./skills/comment-replies";
import { buildCtas } from "./skills/cta";
import { draftDmReplies } from "./skills/dm-replies";
import { rankHooks } from "./skills/hook-scorer";
import { humanize } from "./skills/humanizer";
import { writeReel } from "./skills/reel-scriptwriter";
import { editForRetention } from "./skills/retention";
import { findSeries } from "./skills/series-finder";
import { tearDown } from "./skills/teardown";
import { cloneVoice } from "./skills/voice-cloner";

/**
 * The built-in engine: rules, word lists and templates driven by the voice
 * profile. No keys, no network, same answer every time.
 */
export const rulesEngine = createRulesEngine("Built-in rules", {
  "voice-cloner": cloneVoice,
  "bio-auditor-0-to-100": auditBio,
  "hook-scorer": rankHooks,
  "reel-scriptwriter": writeReel,
  "niche-series-finder": findSeries,
  "de-ai-humanizer": humanize,
  "comment-reply-drafter": draftCommentReplies,
  "dm-reply-drafter": draftDmReplies,
  "carousel-architect": planCarousel,
  "competitor-teardown": tearDown,
  "retention-editor": editForRetention,
  "cta-bridge-builder": buildCtas,
  "content-calendar-planner": planCalendar,
});

export { composeEngine, isPromise, type SkillEngine } from "./adapter";
export type * from "./types";
