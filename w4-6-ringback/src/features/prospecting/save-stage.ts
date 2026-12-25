import { toast } from "@/components/ui/toast";
import { stageOf } from "@/lib/prospects";
import type { Prospect, ProspectPatch, ProspectStage } from "@/lib/types";
import { updateProspect } from "@/store";
import { STAGE_SAVED } from "./words";

/** Moves a shop to another stage, says so, and offers the way back. */
export function saveStage({ id, name }: Prospect, patch: ProspectPatch, stage: ProspectStage) {
  if (stageOf(patch) === stage) return;
  updateProspect(id, { stage: stage === "to_contact" ? null : stage });
  toast(`${name} ${STAGE_SAVED[stage]}`, {
    undo: () => updateProspect(id, { stage: patch.stage ?? null }),
  });
}
