"use client";

import { joinNames } from "@/lib/sim/text";
import { useSim } from "@/lib/sim/store";
import { UnsentText } from "@/components/ui/UnsentText";
import { Said, ShowInThread } from "../Origin";
import { Margin, Note, Row, Title } from "../Row";
import { Try } from "../Try";
import { agenda, askedFor, sayEventTime, sayWas, type AgendaRow } from "../view";

export function Calendar() {
  const { rows } = useSim((s) => agenda(s.world));
  const now = useSim((s) => s.world.now);
  return (
    <>
      {rows.length > 0 ? (
        <ul className="drawer-list">
          {rows.map((row) => (
            <Row
              key={row.id}
              id={row.id}
              item={row.event}
              named={row.first}
              look={row.over ? "past" : undefined}
              margin={<Margin lead={row.lead} />}
              more={() => <About row={row} />}
            >
              <Title>{row.event.title}</Title>
              <Note part="when" repeats={row.event.repeat !== undefined}>
                {sayEventTime(row.event, now)}
              </Note>
              {row.was !== undefined && row.first && <Note>Moved from {sayWas(row.was, row.event.start, now)}</Note>}
              {row.clash && !row.over && <span className="drawer-clash">Overlaps {row.clash}</span>}
            </Row>
          ))}
        </ul>
      ) : (
        <Try text="Lunch with Ana tomorrow at 1">Nothing on. Text a plan and it’ll turn up here.</Try>
      )}
      <p className="drawer-aside" data-flow>
        This is a demo calendar, not yours.
      </p>
    </>
  );
}

function About({ row: { event } }: { row: AgendaRow }) {
  const asked = useSim((s) => askedFor(s.world.messages, event.messageId));
  const where = [event.people?.length ? `With ${joinNames(event.people)}.` : "", event.place ? `${event.place}.` : ""].filter(Boolean).join(" ");
  return (
    <>
      {asked && <Said>{asked}</Said>}
      {where && <p className="drawer-note">{where}</p>}
      <div className="drawer-acts">
        <ShowInThread messageId={event.messageId} />
      </div>
      <UnsentText text={`Cancel ${event.title}`} className="drawer-unsent" />
    </>
  );
}
