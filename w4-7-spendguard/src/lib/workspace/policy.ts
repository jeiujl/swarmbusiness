import { diffPolicies } from "@/lib/policy/diff";
import { validateDraft } from "@/lib/policy/validate";
import type { Policy, WorkspaceData } from "@/lib/types";
import type { CommandOf } from "./commands";
import { CommandError, requireNote } from "./errors";
import { findReviewer } from "./people";
import { record } from "./record";
import { rescoreWaiting } from "./requests";
import { published } from "./words";

/** Makes a draft the live policy, and scores the purchases still waiting under it. */
export function publishPolicy(data: WorkspaceData, command: CommandOf<"publishPolicy">): WorkspaceData {
  const reviewer = findReviewer(data, command.reviewerId);
  const [issue] = validateDraft(command.draft);
  if (issue) throw new CommandError("invalid", issue.message);
  const changes = diffPolicies(data.policy, command.draft, data.agents);
  if (changes.length === 0) {
    throw new CommandError("invalid", "This draft is the same as the live policy, so there is nothing to publish.");
  }

  const note = requireNote(command.note, "Add a note saying why the policy changes.");

  // A copy, so that a form that keeps editing its draft cannot change what was published.
  const { rules, approvals } = structuredClone(command.draft);
  const policy: Policy = {
    version: data.policy.version + 1,
    publishedAt: data.clock,
    publishedBy: reviewer.name,
    note,
    rules,
    approvals,
  };
  const next: WorkspaceData = { ...data, policy, policyHistory: [...data.policyHistory, policy] };
  return rescoreWaiting(record(next, published(policy, reviewer, changes)), `Under version ${policy.version} of the policy`);
}
