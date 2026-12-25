import { undoable } from "@/components/lead";
import { toast } from "@/components/ui";
import { plural } from "@/lib/format";
import { usePulse } from "@/lib/store";
import type { Lead, Sequence } from "@/lib/types";

type Actions = ReturnType<typeof usePulse.getState>;

/** One change to who gets what, with the way back. */
function change(lead: Lead, title: string, act: (actions: Actions) => void, note?: string): void {
  const putBack = undoable(lead.id, () => act(usePulse.getState()));
  toast({
    title,
    description: note ? `${lead.name}. ${note}` : lead.name,
    action: { label: "Undo", onClick: putBack },
  });
}

/** `left` is the sequence they were still in. Nobody is chased by two at once. */
export function enroll(lead: Lead, { id, name }: Sequence, left?: Sequence): void {
  change(
    lead,
    `Added to ${name}`,
    ({ enrollInSequence }) => enrollInSequence(lead.id, id),
    left && `No longer in ${left.name}`,
  );
}

export function removeFrom(lead: Lead, { name }: Sequence): void {
  change(lead, `Removed from ${name}`, ({ leaveSequence }) => leaveSequence(lead.id));
}

export function setOnHold(lead: Lead, isOnHold: boolean): void {
  const { sequence } = lead;
  if (!sequence) return;
  const status = isOnHold ? "paused" : "active";
  change(lead, isOnHold ? "Follow-up paused" : "Follow-up resumed", ({ updateLead }) =>
    updateLead(lead.id, { sequence: { ...sequence, status } }),
  );
}

/** `inside` is how many people this holds up or sets going again. */
export function turn({ id, name }: Sequence, isOn: boolean, inside: number): void {
  const { setSequenceActive } = usePulse.getState();
  setSequenceActive(id, isOn);
  const people = plural(inside, "person", "people");
  toast({
    title: `${name} is ${isOn ? "on" : "off"}`,
    description:
      inside === 0
        ? undefined
        : isOn
          ? `${people} in it can go on`
          : `${people} in it ${inside === 1 ? "waits" : "wait"} until it is back on`,
    action: { label: "Undo", onClick: () => setSequenceActive(id, !isOn) },
  });
}
