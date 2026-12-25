"use client";

import { useState } from "react";
import { DecisionStamp } from "@/components/decision/decision-stamp";
import { Button } from "@/components/ui/button";
import { CellNote, Fold, RowTarget, Table, TableBody, TableHead, Td, Th, Tr } from "@/components/ui/table";
import type { LedgerRow } from "@/lib/analytics";
import { formatMoney } from "@/lib/money";
import { useConsole } from "@/lib/store";
import { formatDay } from "@/lib/time";
import { decisionNote } from "./decision-note";
import { openRequest, requestHref, useOpenRequestId } from "./open-request";

export interface RequestListProps {
  /** What these are, for screen readers: "Recent requests from the Travel Desk Agent". */
  label: string;
  /** In the order they should be read. */
  rows: readonly LedgerRow[];
  /** What the second line of each row names: who asked, or who sells. Leave out the one the page is already about. */
  names: "agent" | "vendor";
  /** Shows this many first, with a button for the rest. */
  limit?: number;
}

/** Purchases in a side pane or a drawer: date, item, amount and decision. Each opens over the page. */
export function RequestList({ label, rows, names, limit = 8 }: RequestListProps) {
  const data = useConsole((state) => state.data);
  const openId = useOpenRequestId();
  const [isWhole, setWhole] = useState(false);
  const shown = isWhole ? rows : rows.slice(0, limit);

  return (
    <>
      <Table label={label}>
        <TableHead>
          <Th hideBelow="medium">Date</Th>
          <Th>Item</Th>
          <Th align="end">Amount</Th>
          <Th hideBelow="medium">Decision</Th>
        </TableHead>
        <TableBody>
          {shown.map((row) => {
            const { id, item, submittedAt, agentId, vendorId } = row.request;
            const name = names === "agent" ? data.agents[agentId].name : data.vendors[vendorId].name;
            const day = formatDay(submittedAt);
            const { decision } = row.evaluation;
            const note = decisionNote(data, row);
            return (
              <Tr
                key={id}
                data-request-id={id}
                data-decision={decision}
                selected={id === openId}
                onActivate={() => openRequest(id)}
              >
                <Td figure hideBelow="medium" className="text-ink-2">
                  {day}
                </Td>
                <Td>
                  <RowTarget href={requestHref(id)}>{item}</RowTarget>
                  <CellNote>
                    {name}
                    <span className="@medium/pane:hidden">
                      , <span className="figure">{day}</span>
                    </span>
                  </CellNote>
                  <Fold below="medium" className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <DecisionStamp decision={decision} />
                    <CellNote>{note}</CellNote>
                  </Fold>
                </Td>
                <Td align="end" figure>
                  {formatMoney(row.usdCents)}
                </Td>
                <Td hideBelow="medium">
                  <DecisionStamp decision={decision} />
                  <CellNote className="mt-0.5">{note}</CellNote>
                </Td>
              </Tr>
            );
          })}
        </TableBody>
      </Table>
      {shown.length < rows.length ? (
        <div className="border-t border-line px-gutter py-2">
          <Button size="sm" variant="ghost" className="-ml-2.5" onClick={() => setWhole(true)}>
            Show all {rows.length}
          </Button>
        </div>
      ) : null}
    </>
  );
}
