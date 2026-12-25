import { simulatedReference } from "@/lib/adapters/payments";
import { ENGINE_NAME } from "@/lib/engine";
import { formatMoney } from "@/lib/money";
import type { PolicyChange } from "@/lib/policy/diff";
import type { Decision, Evaluation, Person, Policy, Review, Vendor, VendorStatus, WorkspaceData } from "@/lib/types";
import { byPerson } from "./people";
import type { Happening } from "./record";

const BY_ENGINE = { type: "engine", name: ENGINE_NAME, title: null } as const;

/** What the audit log says about a new request. */
export function decided(data: WorkspaceData, evaluation: Evaluation): Happening {
  const purchase = purchaseOf(data, evaluation.requestId);
  const did: Record<Decision, string> = {
    APPROVE: `approved ${purchase}`,
    REVIEW: `sent ${purchase} to review`,
    DENY: `denied ${purchase}`,
  };
  return {
    ...about(data, evaluation.requestId),
    kind: "request.decided",
    actor: BY_ENGINE,
    summary: `The rules ${did[evaluation.decision]}.`,
    detail: `${data.requests[evaluation.requestId].item}. ${reasonsFor(evaluation)}`,
    decision: evaluation.decision,
    confidence: evaluation.confidence,
  };
}

/** What it says when a change to the policy or a vendor moved a waiting request. */
export function rescored(data: WorkspaceData, evaluation: Evaluation, cause: string): Happening {
  const purchase = purchaseOf(data, evaluation.requestId);
  const moved: Record<Decision, string> = {
    APPROVE: `the rules approved ${purchase}, which was waiting for review`,
    REVIEW: `${purchase} still needs a person, for different reasons`,
    DENY: `the rules denied ${purchase}, which was waiting for review`,
  };
  return {
    ...about(data, evaluation.requestId),
    kind: "request.rescored",
    actor: BY_ENGINE,
    summary: `${cause}, ${moved[evaluation.decision]}.`,
    detail: reasonsFor(evaluation),
    decision: evaluation.decision,
    confidence: evaluation.confidence,
  };
}

export function firstApproval(data: WorkspaceData, requestId: string, reviewer: Person, note: string): Happening {
  return {
    ...about(data, requestId),
    kind: "review.first-approval",
    actor: byPerson(reviewer),
    summary: `${reviewer.name} gave the first of two approvals for ${purchaseOf(data, requestId)}.`,
    detail: note,
  };
}

export function reviewed(data: WorkspaceData, review: Review, isSecondApproval: boolean): Happening {
  const { requestId, reviewer, note } = review;
  const isApproved = review.verdict === "APPROVED";
  const did = isSecondApproval ? "gave the second approval for" : isApproved ? "approved" : "denied";
  return {
    ...about(data, requestId),
    kind: isApproved ? "review.approved" : "review.denied",
    actor: byPerson(reviewer),
    summary: `${reviewer.name} ${did} ${purchaseOf(data, requestId)}.`,
    detail: isApproved ? `${note}\n${payment(requestId)}` : note,
    decision: isApproved ? "APPROVE" : "DENY",
  };
}

export function published(policy: Policy, reviewer: Person, changes: PolicyChange[]): Happening {
  const lines = changes.map(({ label, before, after }) => `${label}: ${after}, was ${before}.`);
  return {
    kind: "policy.published",
    actor: byPerson(reviewer),
    summary: `${reviewer.name} published version ${policy.version} of the policy.`,
    detail: [policy.note, ...lines].join("\n"),
  };
}

/** Where a vendor stands: "on the approved list". */
export function vendorPlace(status: VendorStatus): string {
  return status === "unknown" ? "off both lists" : `on the ${status} list`;
}

/** "added Tokenquay to the approved list", "took Notion off the approved list" */
export function vendorStatusChanged({ name, status: before }: Vendor, after: VendorStatus): string {
  return after === "unknown" ? `took ${name} off the ${before} list` : `added ${name} to the ${after} list`;
}

/** "added Harborlane Supply to the approved list" */
export function vendorListed({ name, status }: Vendor): string {
  return status === "unknown"
    ? `added ${name} as a vendor, not yet on the approved list`
    : `added ${name} to the ${status} list`;
}

/** "the Dev Infra Agent's $40.00 purchase from GitHub" */
function purchaseOf(data: WorkspaceData, requestId: string): string {
  const { agentId, vendorId } = data.requests[requestId];
  const amount = formatMoney(data.evaluations[requestId].usdCents);
  return `the ${data.agents[agentId].name}'s ${amount} purchase from ${data.vendors[vendorId].name}`;
}

function about(data: WorkspaceData, requestId: string): Pick<Happening, "requestId" | "vendorId" | "agentId" | "usdCents"> {
  const { agentId, vendorId } = data.requests[requestId];
  return { requestId, vendorId, agentId, usdCents: data.evaluations[requestId].usdCents };
}

/** An approval needs no more than its headline. Anything stopped gets every reason, because someone will ask. */
function reasonsFor({ decision, headline, reasons, requestId }: Evaluation): string {
  return decision === "APPROVE" ? `${headline}. ${payment(requestId)}` : reasons.join(" ");
}

const payment = (requestId: string): string => `Simulated payment ${simulatedReference(requestId)}.`;
