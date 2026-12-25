import type { ManualPurchase } from "@/lib/data/manual";
import type { ScenarioKey } from "@/lib/data/scenarios";
import type { PolicyDraft, Vendor, VendorStatus, WorkspaceData } from "@/lib/types";
import type { Command } from "@/lib/workspace/commands";

/** What an action did. `message` is written for the person who clicked. */
export type ActionResult = { ok: true } | { ok: false; message: string };

/** Like ActionResult, and names the request so the screen can open it. */
export type RequestResult = { ok: true; requestId: string } | { ok: false; message: string };

/** A scripted request that has arrived, and the id it was given. */
export interface Arrival {
  key: string;
  requestId: string;
}

export interface FeedState {
  /** True while scripted requests arrive on a timer. Starts false and is not remembered. */
  playing: boolean;
  /** Scripted requests that have arrived, in order. */
  arrived: readonly Arrival[];
  /** How many scripted requests are still to come. */
  remaining: number;
  /** The newest arrival in this tab, for the arrival motion. Null after a reload, so nothing replays. */
  latestId: string | null;
}

export interface ConsoleState {
  data: WorkspaceData;
  /** False until a stored session has been restored. The first render is always the seed. */
  ready: boolean;
  /** The signed-in reviewer. Decisions and changes are recorded under this person. */
  reviewerId: string;
  feed: FeedState;
  /** Something the person should know, such as a stored session that could not be read. */
  notice: string | null;
  /** Every change since the seed, in order. This is what gets stored and replayed. */
  commands: readonly Command[];

  /** Brings in the next scripted request. */
  arriveNext(): RequestResult;
  /** Brings in one scenario's request now. If it has already arrived, returns that request. */
  arriveScenario(key: ScenarioKey): RequestResult;
  /** Sends a purchase typed in by hand through the same checks. */
  submit(purchase: ManualPurchase): RequestResult;
  approve(requestId: string, note: string): ActionResult;
  deny(requestId: string, note: string): ActionResult;
  publishPolicy(draft: PolicyDraft, note: string): ActionResult;
  setVendorStatus(vendorId: string, status: VendorStatus, note: string): ActionResult;
  editVendorNote(vendorId: string, riskNote: string, riskLevel: Vendor["riskLevel"]): ActionResult;
  addVendor(vendor: Omit<Vendor, "statusChangedAt" | "statusChangedBy">): ActionResult;
  setAgentFrozen(agentId: string, frozen: boolean, note: string): ActionResult;
  recordExport(label: string): ActionResult;
  switchReviewer(reviewerId: string): ActionResult;
  setPlaying(playing: boolean): void;
  dismissNotice(): void;
  /** Back to Thursday, December 17, 10:40 AM, as if nothing had happened. */
  resetDemo(): void;
}
