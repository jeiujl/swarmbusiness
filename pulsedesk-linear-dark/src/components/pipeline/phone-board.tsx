"use client";

import { Ellipsis } from "lucide-react";
import { Tabs } from "radix-ui";
import { useRef, useState } from "react";
import {
  ContactLink,
  LostReasonDialog,
  midSentence,
  StageIcon,
  StageMenu,
  useStageMoves,
} from "@/components/lead";
import { IconButton } from "@/components/ui";
import { money, plural } from "@/lib/format";
import { useVertical } from "@/lib/store";
import { STAGE_KEYS, type StageKey } from "@/lib/types";
import { cn } from "@/lib/utils";
import { cardFrame, LeadCardContent } from "./lead-card";
import type { BoardProps } from "./pipeline-view";

/** One stage at a time, with all six a tap away. */
export function PhoneBoard({ workspace, totals, visits, freshId }: BoardProps) {
  const { leads, board } = workspace;
  const { stageLabels, lexicon } = useVertical();
  const picker = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<StageKey>(
    () =>
      (freshId && leads[freshId]?.stage) ||
      (STAGE_KEYS.find((key) => board[key].length > 0) ?? "new"),
  );
  /* The card that held focus has left this list, so focus goes to the stage it left. */
  const moves = useStageMoves(() => {
    picker.current?.querySelector<HTMLElement>('[data-state="active"]')?.focus();
  });
  const { count, value } = totals[stage];

  return (
    <Tabs.Root value={stage} onValueChange={(next) => setStage(next as StageKey)}>
      <Tabs.List
        ref={picker}
        aria-label="Stage"
        className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border bg-line"
      >
        {STAGE_KEYS.map((key) => (
          <Tabs.Trigger
            key={key}
            value={key}
            className="flex min-h-15 flex-col gap-0.5 bg-canvas px-2.5 py-2 text-left text-ink-2 -outline-offset-2 data-[state=active]:bg-raised data-[state=active]:text-ink"
          >
            <span className="flex w-full items-center justify-between">
              <span className="text-lg leading-5 font-medium tabular-nums">{totals[key].count}</span>
              <StageIcon stage={key} />
            </span>
            <span className="text-xs leading-4">{stageLabels[key]}</span>
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      <Tabs.Content value={stage} tabIndex={-1} className="mt-4 outline-hidden">
        {count > 0 ? (
          <>
            <h2 className="mb-2 text-sm text-ink-2">
              {plural(count, "lead", "leads")}, {money(value)} {midSentence(lexicon.valueLabel)}
            </h2>
            <ul data-testid={`stage-col-${stage}`} className="flex flex-col gap-2">
              {board[stage].map((id) => {
                const lead = leads[id];
                if (!lead) return null;
                return (
                  <li key={id} className="relative">
                    <ContactLink
                      leadId={id}
                      data-testid={`lead-card-${id}`}
                      className={cn(cardFrame(id === freshId), "p-3 active:bg-raised")}
                    >
                      <LeadCardContent
                        lead={lead}
                        visitAt={visits.get(id) ?? null}
                        isFresh={id === freshId}
                        nameClassName="pr-9"
                      />
                    </ContactLink>
                    <span className="absolute top-1 right-1">
                      <StageMenu stage={lead.stage} onPick={(to) => moves.move(id, to)}>
                        <IconButton icon={Ellipsis} label={`Move ${lead.name}`} />
                      </StageMenu>
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <p className="py-6 text-center text-sm text-ink-2">
            Nobody in {stageLabels[stage]} right now.
          </p>
        )}
      </Tabs.Content>
      <LostReasonDialog
        lead={moves.losing ? leads[moves.losing.leadId] : undefined}
        onPick={moves.confirmLost}
        onCancel={moves.cancelLost}
      />
    </Tabs.Root>
  );
}
