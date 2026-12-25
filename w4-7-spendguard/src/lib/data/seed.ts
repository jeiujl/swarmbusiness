import { fromLocal } from "@/lib/time";
import type { WorkspaceData } from "@/lib/types";
import { applyCommands, type Command } from "@/lib/workspace/commands";
import { createWorkspace } from "@/lib/workspace/create";
import { AGENTS } from "./agents";
import { toRequest } from "./arrivals";
import { COMPANY, DEMO_NOW } from "./company";
import type { LedgerEntry } from "./entry";
import { LEDGER } from "./ledger";
import { REVIEWERS } from "./people";
import { FIRST_POLICY, OPENED_AT } from "./policies";
import { TIMELINE } from "./timeline";
import { OPENING_VENDORS } from "./vendors";

export interface Seed {
  /** The workspace as it is when the demo opens. */
  data: WorkspaceData;
  /** Request ids by the stable keys the data files use. */
  idByKey: ReadonlyMap<string, string>;
  /** Changes whenever anything in the seed does, because the last audit hash covers every event before it. */
  fingerprint: string;
}

const FIRST_NUMBER = 1001;

type IdOf = (key: string) => string | undefined;

/** Submits a purchase, then records what people decided about it. */
function commandsFor(entry: LedgerEntry, idOf: IdOf): Command[] {
  const requestId = idOf(entry.key) ?? "";
  return [
    { type: "submit", request: toRequest(entry, requestId, fromLocal(entry.at), "history", idOf) },
    ...(entry.verdicts ?? []).map(({ verdict, by, at, note }): Command => ({
      type: verdict, requestId, reviewerId: by, note, at: fromLocal(at),
    })),
  ];
}

const timeOf = (command: Command): string => (command.type === "submit" ? command.request.submittedAt : command.at);

const byTime = (a: Command, b: Command): number => {
  const [first, second] = [timeOf(a), timeOf(b)];
  return first < second ? -1 : first > second ? 1 : 0;
};

/** Plays Marrowby's history from July 1 through the same commands the console uses, so it obeys the same rules. */
export function buildSeed(): Seed {
  const idByKey = new Map(LEDGER.map(({ key }, index) => [key, `REQ-${FIRST_NUMBER + index}`]));
  const history = [...LEDGER.flatMap((entry) => commandsFor(entry, (key) => idByKey.get(key))), ...TIMELINE].sort(byTime);
  const opened = createWorkspace({
    company: COMPANY,
    reviewers: [...REVIEWERS],
    agents: AGENTS,
    vendors: OPENING_VENDORS,
    policy: FIRST_POLICY,
    clock: OPENED_AT,
  });
  const played = applyCommands(opened, history);
  return {
    data: { ...played, clock: DEMO_NOW },
    idByKey,
    fingerprint: played.audit[played.audit.length - 1].hash,
  };
}

let seed: Seed | undefined;

/** The seed, built once per process and shared. Nothing may change it: every command returns new data. */
export function getSeed(): Seed {
  seed ??= buildSeed();
  return seed;
}

export function seedWorkspace(): WorkspaceData {
  return getSeed().data;
}
