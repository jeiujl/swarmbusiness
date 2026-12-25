"use client";

import { UnsentText } from "@/components/ui/UnsentText";
import { plural } from "@/lib/sim/kit";
import { showCompanion } from "@/lib/sim/page";
import { useSim } from "@/lib/sim/store";
import { draft, useRehearsal } from "./draftThread";

/*
 * Each promise in the control section comes with something that proves it. These
 * are the proofs: one reads the draft beside it, two read the visitor's own thread.
 */

const VERDICT = {
  draft: "That draft is still waiting for you.",
  scheduled: "That draft is still waiting for you.",
  sent: "You said yes, so it went.",
  replied: "You said yes, so it went.",
  discarded: "You said no, so it stayed.",
};

export function Verdict() {
  const state = useRehearsal((r) => draft(r.world).state);
  return <span role="status">{VERDICT[state]}</span>;
}

export function MemoryCount() {
  const n = useSim((s) => s.world.memories.length);
  return (
    <button type="button" onClick={() => showCompanion("memory")} className="landing-link">
      {n ? `Read the ${plural(n, "thing")} it knows now` : "It knows nothing right now. Look"}
    </button>
  );
}

/** Whatever it remembers, there is always something here to make it forget. */
export function ForgetOne() {
  const text = useSim(({ world }) => {
    const [latest] = world.memories;
    if (world.memories.some((m) => m.key === "seat-window")) return "Forget the window seat";
    return latest ? `Forget “${latest.text}”` : "What do you remember about me?";
  });
  return <UnsentText text={text} className="landing-try" />;
}
