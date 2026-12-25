"use client";

import { lowerFirst } from "@/lib/sim/text";
import { sim, useSim } from "@/lib/sim/store";
import type { Memory } from "@/lib/sim/types";
import { Said, ShowInThread } from "../Origin";
import { Margin, Row, Title } from "../Row";
import { Try } from "../Try";
import { memoryRows, sayLearned } from "../view";

export function Remembers() {
  const rows = useSim((s) => memoryRows(s.world));
  if (!rows.length) {
    return <Try text="I’m vegetarian">Nothing yet. Tell it something about you and it’ll keep it here.</Try>;
  }
  return (
    <ul className="drawer-list">
      {rows.map(({ memory, lead }) => (
        <Row key={memory.id} item={memory} margin={<Margin lead={lead} />} more={() => <Source memory={memory} />}>
          <Title>{memory.text}</Title>
        </Row>
      ))}
    </ul>
  );
}

function Source({ memory }: { memory: Memory }) {
  const learned = useSim((s) => sayLearned(memory.learnedAt, s.world.now));
  return (
    <>
      {memory.quote && <Said>{memory.quote}</Said>}
      <p className="drawer-note">
        {memory.quote || !memory.source ? `You said so ${learned}.` : `Learned from ${lowerFirst(memory.source)}, ${learned}.`}
      </p>
      <div className="drawer-acts">
        <ShowInThread messageId={memory.messageId} />
        <button type="button" className="drawer-act" data-tone="stop" onClick={() => sim().forgetMemory(memory.key)}>
          Forget
        </button>
      </div>
    </>
  );
}
