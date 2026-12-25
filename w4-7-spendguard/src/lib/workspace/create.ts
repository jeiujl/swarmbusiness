import type { Agent, Company, Iso, Person, Policy, Vendor, WorkspaceData } from "@/lib/types";
import { record } from "./record";

interface WorkspaceSetup {
  company: Company;
  /** The first one is signed in when the demo opens. */
  reviewers: Person[];
  /** As a list, or keyed by id. */
  agents: readonly Agent[] | Record<string, Agent>;
  vendors: readonly Vendor[] | Record<string, Vendor>;
  policy: Policy;
  clock: Iso;
}

/** A workspace in which nothing has happened yet. Everything after this goes through `applyCommand`. */
export function createWorkspace({ company, reviewers, agents, vendors, policy, clock }: WorkspaceSetup): WorkspaceData {
  const empty: WorkspaceData = {
    company,
    reviewers,
    agents: byId(agents),
    vendors: byId(vendors),
    requests: {},
    order: [],
    evaluations: {},
    reviews: {},
    caseEvents: {},
    policy,
    policyHistory: [policy],
    audit: [],
    clock,
  };
  return record(empty, {
    kind: "system.seeded",
    actor: { type: "system", name: "SpendGuard", title: null },
    summary: `SpendGuard opened a demo workspace for ${company.name}.`,
    detail: "Simulated demo data — no real payments.",
  });
}

function byId<Item extends { id: string }>(items: readonly Item[] | Record<string, Item>): Record<string, Item> {
  return Object.fromEntries(Object.values(items).map((item: Item) => [item.id, item]));
}
