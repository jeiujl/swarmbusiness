"use client";

import { CircleX, Flag } from "lucide-react";
import { useBusiness, useFill } from "@/lib/store";
import type { Lead } from "@/lib/types";
import { Section } from "./section";

/**
 * An answer that was not a good one. On someone who is lost it is part of why; on someone still in
 * play it is only a warning, since a car that is not safe to drive is a job, not a reason to say no.
 */
function Flagged({ isLost }: { isLost: boolean }) {
  const Icon = isLost ? CircleX : Flag;
  return (
    <span className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-2">
      <Icon aria-hidden className="size-3.5 shrink-0" strokeWidth={1.75} />
      {isLost ? "Counts against them" : "Keep in mind"}
    </span>
  );
}

/** The story in a sentence or two, then the answers. One that is not a good sign says so. */
export function LearnedSection({ lead }: { lead: Lead }) {
  const { agentName } = useBusiness();
  const fill = useFill();
  return (
    <Section title={lead.answeredBy === "ai" ? `What ${agentName}, AI, learned` : "Summary"}>
      <p className="text-pretty">{fill(lead.summary, lead)}</p>
      {lead.qualification.length > 0 && (
        <dl className="mt-1 grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-3">
          {lead.qualification.map(({ label, value, ok }) => (
            <div key={label} className="col-span-2 grid grid-cols-subgrid border-t py-1.5">
              <dt className="text-ink-3">{label}</dt>
              <dd className="min-w-0 break-words">
                {fill(value, lead)}
                {!ok && <Flagged isLost={lead.stage === "lost"} />}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </Section>
  );
}
