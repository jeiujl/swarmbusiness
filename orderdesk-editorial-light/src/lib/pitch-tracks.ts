import { RFQS } from "@/data/rfqs";
import type { Step, TrackId } from "@/lib/pitch";
import type { Cast } from "@/lib/pitch-cast";
import { coldSteps } from "@/lib/pitch-cold";
import { investorSteps } from "@/lib/pitch-investor";

/** Which steps a track has on this desk today, and what it goes without. */

export const stepsFor = (track: TrackId, cast: Cast): Step[] =>
  track === "cold" ? coldSteps(cast) : investorSteps(cast);

/** What the presenter should know is missing, because the desk has nothing to show for it. todo is what the inbox has left. */
export function leftOut(track: TrackId, { price, swap, scan, final, asks }: Cast, todo: number): string[] {
  const cold = track === "cold";
  return [
    ...(todo > 0 ? [] : ["A full inbox: every request on that list is done. “Reset the demo” brings them back."]),
    ...(price ? [] : ["A price stopped at the floor: no sample asks for one today."]),
    ...(cold && !swap ? ["A substitute: no sample needs a part you are short of today."] : []),
    ...(!cold && !scan ? ["The scanned request: there is none among the samples."] : []),
    ...(!cold && !asks ? ["The manager's side: no price is waiting for an answer."] : []),
    ...(final ? [] : ["Approval, quote and ERP file: no sample could be read."]),
  ];
}

export interface Prop {
  docId: string;
  /** "A buyer naming prices" */
  title: string;
}

/** The requests a show works on, in the order they come up. */
export const propsOf = (steps: Pick<Step, "scene">[]): Prop[] =>
  [...new Set(steps.flatMap(({ scene }) => scene?.order?.docId ?? []))].map((docId) => {
    const rfq = RFQS.find(({ id }) => id === docId);
    return { docId, title: rfq?.sample?.title ?? rfq?.subject ?? docId };
  });
