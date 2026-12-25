"use client";

import { planById } from "@/content/pricing";
import { useJoin } from "./join";

/** What they picked in the pricing section, carried down to the form, with a way out. */
export function ChosenPlan() {
  const { plan: id, billing, choose } = useJoin();
  if (!id) return null;
  const plan = planById(id);
  return (
    <p className="landing-chosen">
      You picked {plan.name}
      {plan.monthly > 0 && `, paid ${billing}`}.{" "}
      <button type="button" onClick={() => choose(null)} className="landing-link">
        Just the waitlist
      </button>
    </p>
  );
}
