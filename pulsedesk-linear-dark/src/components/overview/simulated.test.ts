import { describe, expect, it } from "vitest";
import { VERTICALS, buildWorkspace } from "@/lib/data";
import type { Lead, StageKey, Workspace } from "@/lib/types";
import { newestSimulated, simulatedPart } from "./simulated";

const NOW = new Date(2026, 0, 14, 12).getTime();
const { roofing } = VERTICALS;

/** The sample workspace after a simulated lead has landed in `stage`. */
function land(workspace: Workspace, stage: StageKey, lead: Partial<Lead> = {}): Workspace {
  const model = Object.values(workspace.leads).find(({ kind }) => kind === "lead")!;
  const landed: Lead = {
    ...model,
    id: "roofing_sim",
    source: "missed_call",
    createdAt: NOW,
    value: 2000,
    ...lead,
    stage,
    simulated: true,
  };
  return {
    ...workspace,
    leads: { ...workspace.leads, [landed.id]: landed },
    board: { ...workspace.board, [stage]: [landed.id, ...workspace.board[stage]] },
  };
}

const sample = buildWorkspace("roofing", NOW);

describe("newestSimulated", () => {
  it("finds nobody in the sample data", () => {
    expect(newestSimulated(sample)).toBeUndefined();
  });

  it("goes by when they came in, not by where they are kept", () => {
    const one = land(sample, "new", { id: "roofing_later", createdAt: NOW });
    const two = land(one, "new", { id: "roofing_earlier", createdAt: NOW - 5000 });
    expect(newestSimulated(two)?.id).toBe("roofing_later");
  });
});

describe("simulatedPart", () => {
  it("is empty until something has been simulated", () => {
    expect(simulatedPart(roofing, sample, NOW)).toEqual({});
  });

  it("is what the booked call added, and nothing else", () => {
    const part = simulatedPart(roofing, land(sample, "booked"), NOW);
    expect(part.booked).toBe(1);
    expect(part.pipeline).toBe(2000);
    expect(part.recovered).toBe(0);
  });

  it("adds up over several runs", () => {
    const twice = land(land(sample, "booked"), "new", { id: "roofing_second", value: 500 });
    expect(simulatedPart(roofing, twice, NOW).pipeline).toBe(2500);
  });
});
