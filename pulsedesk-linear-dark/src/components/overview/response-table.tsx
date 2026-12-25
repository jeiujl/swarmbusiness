"use client";

import { ContactLink, ResponseTime } from "@/components/lead";
import { ago, latency } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { Cell, DataTable, HeadCell } from "./data-table";
import { BY_PERSON, isByPerson, type StripSample } from "./response-strip";

/** The strip as rows: newest lead first, then how it was before, shortest wait first. */
export function ResponseTable({ now, before }: { now: StripSample[]; before: StripSample[] }) {
  const clock = useNow();
  return (
    <div className="grid gap-4 md:grid-cols-[2fr_1fr]">
      <DataTable
        caption="Now"
        head={
          <>
            <HeadCell>Lead</HeadCell>
            <HeadCell>Arrived</HeadCell>
            <HeadCell isNumber>First answer</HeadCell>
          </>
        }
      >
        {now.toReversed().map((sample) => {
          const { id, lead, label, ms } = sample;
          return (
            <tr key={id}>
              <Cell>
                {lead ? (
                  <ContactLink leadId={lead.id} className="rounded-xs hover:underline">
                    {lead.name}
                  </ContactLink>
                ) : (
                  label
                )}
              </Cell>
              <Cell isQuiet>{lead && ago(lead.createdAt, clock)}</Cell>
              <Cell isNumber>
                {isByPerson(sample) && (
                  <span className="mr-3 text-xs text-ink-3 max-sm:sr-only">{BY_PERSON}</span>
                )}
                {lead ? <ResponseTime lead={lead} /> : <span className="num">{latency(ms)}</span>}
              </Cell>
            </tr>
          );
        })}
      </DataTable>
      <DataTable
        caption="Before PulseDesk"
        head={
          <>
            <HeadCell>Before PulseDesk</HeadCell>
            <HeadCell isNumber>First answer</HeadCell>
          </>
        }
      >
        {before
          .toSorted((a, b) => a.ms - b.ms)
          .map(({ id, ms }, i) => (
            <tr key={id}>
              <Cell isQuiet>Lead {i + 1}</Cell>
              <Cell isNumber>
                <span className="num">{latency(ms)}</span>
              </Cell>
            </tr>
          ))}
      </DataTable>
    </div>
  );
}
