"use client";

import Link from "next/link";
import { ContactLink, NeedsPerson } from "@/components/lead";
import { Button, Card, CardHeader, EmptyState } from "@/components/ui";
import { ago, plural } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { needsPerson } from "@/lib/metrics";
import { ROUTES } from "@/lib/routes";
import { useBusiness, useWorkspace } from "@/lib/store";
import type { Lead } from "@/lib/types";

const SHOWN = 4;

/** A gas smell goes in front of everybody, however long they have waited. */
const isInDanger = ({ tags }: Lead) => tags.includes("Safety");

/** Leads the AI has handed over, with the reason, most urgent first. */
export function NeedsYou() {
  const workspace = useWorkspace();
  const { agentName } = useBusiness();
  const now = useNow();
  const waiting = needsPerson(workspace).toSorted(
    (a, b) => Number(isInDanger(b)) - Number(isInDanger(a)),
  );
  const hidden = waiting.length - SHOWN;
  return (
    <Card asChild>
      <section aria-labelledby="needs-you" className="flex flex-col" data-testid="needs-you">
        <CardHeader
          title={<span id="needs-you">Needs you</span>}
          description={
            waiting.length > 0
              ? `${agentName}, the AI, stopped and left ${waiting.length === 1 ? "this one" : "these"} to a person.`
              : undefined
          }
          className="items-start pt-3"
        />
        {waiting.length === 0 ? (
          <EmptyState
            title="Nobody is waiting for you"
            body={`${agentName}, the AI, has every open conversation. When one needs a person, it shows up here with the reason.`}
            className="flex-1 justify-center border-t py-10"
          />
        ) : (
          <ul className="flex-1 divide-y border-t">
            {waiting.slice(0, SHOWN).map((lead) => (
              <li
                key={lead.id}
                className="group relative flex items-start gap-3 px-4 py-3 hover:bg-hover"
              >
                <div className="min-w-0 flex-1">
                  <p className="flex items-baseline gap-2">
                    <ContactLink
                      leadId={lead.id}
                      className="truncate rounded-xs text-base font-medium after:absolute after:inset-0"
                    >
                      {lead.name}
                    </ContactLink>
                    <span className="shrink-0 text-xs text-ink-3">
                      {ago(lead.lastActivityAt, now)}
                    </span>
                  </p>
                  <NeedsPerson reason={lead.needsHuman ?? ""} className="mt-0.5 text-sm" />
                </div>
                <span
                  aria-hidden
                  className="mt-0.5 flex h-7 shrink-0 items-center rounded-md border bg-raised px-2.5 text-xs font-medium group-hover:border-line-strong group-hover:bg-raised-hover pointer-coarse:h-10 pointer-coarse:px-3.5"
                >
                  Open
                </span>
              </li>
            ))}
          </ul>
        )}
        {hidden > 0 && (
          <div className="border-t px-2 py-1.5 pointer-coarse:px-1">
            <Button asChild variant="ghost" size="sm">
              <Link href={ROUTES.inbox}>See {plural(hidden, "more", "more")} in the inbox</Link>
            </Button>
          </div>
        )}
      </section>
    </Card>
  );
}
