/**
 * Prints what a skill writes, so you can read it the way a creator would.
 *
 *   npm run show -- hook-scorer maya
 *   npm run show -- all tomas
 */
import { TEST_VOICES } from "../tests/fixtures/voices";
import { rulesEngine } from "@/lib/engine";
import { SKILL_IDS, type SkillId } from "@/lib/engine/types";
import { SEEDS } from "@/lib/fixtures";
import { createRun } from "@/lib/studio/pipeline";
import { blankWorkspace, workspaceFromSeed } from "@/lib/workspace/seed";
import type { CreatorWorkspace } from "@/lib/workspace/types";

const [wanted = "all", who = "maya", variant = "0"] = process.argv.slice(2);

function workspaceFor(name: string): CreatorWorkspace {
  const seed = SEEDS.find((item) => item.id === name);
  if (seed) return workspaceFromSeed(seed);
  const test = TEST_VOICES[name.toUpperCase() as keyof typeof TEST_VOICES];
  if (!test) {
    const names = [...SEEDS.map((item) => item.id), ...Object.keys(TEST_VOICES).map((key) => key.toLowerCase())];
    throw new Error(`Unknown creator "${name}". Try: ${names.join(", ")}`);
  }
  const { creator, transcripts } = test.input;
  const spoken = transcripts.map((item) => item.text);
  return {
    ...blankWorkspace(name, creator.name, creator.handle),
    transcripts,
    selectedTranscripts: transcripts.map((item) => item.id),
    brief: test.brief,
    // Someone else's comments and messages, to see how this voice answers them.
    latestReelId: transcripts[0]?.id ?? null,
    comments: SEEDS[0]!.comments,
    dms: SEEDS[0]!.dms,
    competitorPosts: SEEDS[0]!.competitorPosts,
    humanizeText: SEEDS[0]!.roughDraft,
    retentionScript: spoken[0] ?? "",
    cta: { content: spoken[0] ?? "", goal: "save", offer: "" },
  };
}

const skills = wanted === "all" ? SKILL_IDS : SKILL_IDS.filter((id) => id.includes(wanted));
if (skills.length === 0) throw new Error(`Unknown skill "${wanted}". Try: ${SKILL_IDS.join(", ")}`);

const workspace = workspaceFor(who);
workspace.variants = Object.fromEntries(SKILL_IDS.map((id) => [id, Number(variant)])) as Record<SkillId, number>;
const run = createRun(workspace, rulesEngine);

for (const skill of skills) {
  console.log(`\n=== ${skill} / ${who} / take ${variant} ===`);
  console.log(JSON.stringify(run.get(skill), null, 2));
}
