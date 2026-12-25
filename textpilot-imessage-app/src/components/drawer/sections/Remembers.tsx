"use client";

import { lowerFirst } from "@/lib/sim/text";
import { sim, useSim } from "@/lib/sim/store";
import type { Memory } from "@/lib/sim/types";
import { Said, ShowInThread } from "../Origin";
import { Margin, Row, Title } from "../Row";
import { Try } from "../Try";
import { lastUsedFor } from "../used";
import { memoryRows, sayLearned } from "../view";

export function Remembers() {
  const rows = useSim((s) => memoryRows(s.world));
  if (!rows.length) {
    return <Try text="I’m vegetarian">It knows nothing about you. Tell it something worth keeping.</Try>;
  }
  return (
    <ul>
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
  const asked = useSim((s) => lastUsedFor(s.world, memory));
  return (
    <>
      {memory.quote && <Said>{memory.quote}</Said>}
      <p className="drawer-note">
        {memory.quote || !memory.source ? `You said so ${learned}.` : `Learned from ${lowerFirst(memory.source)}, ${learned}.`}
      </p>
      {asked && <p className="drawer-note">Last used for “{asked}”.</p>}
      <div className="drawer-acts">
        <ShowInThread messageId={memory.messageId} />
        <button type="button" className="drawer-act" data-tone="stop" onClick={() => sim().forgetMemory(memory.key)}>
          Forget
        </button>
      </div>
    </>
  );
}
