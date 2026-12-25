"use client";

import { UnsentText } from "@/components/ui/UnsentText";
import { cn } from "@/lib/cn";
import { SCENARIO_ORDER, SCENARIOS } from "@/lib/sim/data";
import { useSim } from "@/lib/sim/store";
import "./landing.css";

/** Six texts waiting beside the phone, the way your own side of a thread stacks up. */
export function Presets({ className }: { className?: string }) {
  const played = useSim((s) => s.world.played);
  return (
    <ul aria-label="Texts to try" className={cn("landing-queue", className)}>
      {SCENARIO_ORDER.map((id) => {
        const sent = played.includes(id);
        return (
          <li key={id} data-sent={sent}>
            <span className="landing-sent" aria-hidden={!sent}>
              Sent
            </span>
            <UnsentText scenario={id} text={SCENARIOS[id].text} />
          </li>
        );
      })}
    </ul>
  );
}
