"use client";

import { Search, UserRoundCheck } from "lucide-react";
import { Badge, Button, ConfidenceBadge, Popover } from "@/components/ui";
import { editLine } from "@/components/workbench/bench";
import { isAdded } from "@/lib/added-lines";
import type { LineView } from "./line-view";
import { METHOD_LABEL } from "./line-view";
import { Candidates } from "./question-match";

/** The confidence badge. Opens to show what the match rests on and what else it could be. */
export function MatchDetails({ view, tabIndex }: { view: LineView; tabIndex?: number }) {
  const { read, line, n } = view;
  const { match } = read;
  const matched = view.ctx.book.sku(match?.skuId);
  // A person's word is not a matter of confidence.
  const chosen = isAdded(read) || line.sourced !== null || (view.decision.skuId !== undefined && !line.substituted);
  if (chosen) {
    return (
      <Badge icon={<UserRoundCheck aria-hidden="true" className="size-3.5" />}>
        <span className="sr-only">Picked by hand</span>
      </Badge>
    );
  }
  const badge = <ConfidenceBadge confidence={line.confidence} band={line.band} />;
  if (!match || !matched) return badge;

  return (
    <Popover
      bare
      label={`How line ${n} was matched`}
      trigger={badge}
      tabIndex={tabIndex}
      className="relative flex rounded-tag touch:after:absolute touch:after:-inset-2.5"
      panelClassName="w-96"
    >
      {(close) => (
        <div className="p-4">
          <p className="font-medium">
            {METHOD_LABEL[match.method]}: {matched.mpn}
          </p>
          <ul className="mt-1 list-disc pl-4 text-small text-ink-2">
            {match.evidence.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
          {read.alternatives.length > 0 ? (
            <>
              <p className="mt-4 mb-1 text-small text-ink-3">It could also be</p>
              <Candidates view={view} candidates={read.alternatives.slice(0, 3)} onPick={close} />
            </>
          ) : null}
          <Button
            size="sm"
            data-autofocus
            className="mt-3"
            icon={<Search className="size-3.5" />}
            onClick={() => {
              close();
              editLine(line.id, "item");
            }}
          >
            Search the catalog
          </Button>
        </div>
      )}
    </Popover>
  );
}
