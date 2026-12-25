"use client";

import { sim, useSim } from "@/lib/sim/store";
import type { Nudge } from "@/lib/sim/types";
import { Said, ShowInThread } from "../Origin";
import { Margin, Note, Row, Title } from "../Row";
import { Try } from "../Try";
import { askedFor, nudgeView, sayNudgeTime, sayUntil } from "../view";

export function Nudges() {
  const { rows } = useSim((s) => nudgeView(s.world));
  if (!rows.length) return <Try text="Remind me to call Mom at 6">Nothing set. Ask for a nudge and it’ll text you when it’s time.</Try>;
  return (
    <ul className="drawer-list">
      {rows.map(({ nudge, lead, next }) => (
        <Row
          key={nudge.id}
          item={nudge}
          look={next ? "next" : nudge.status === "done" ? "past" : undefined}
          margin={<Margin lead={lead} />}
          more={() => <Why nudge={nudge} />}
        >
          <Title>{nudge.title}</Title>
          {next && <Until at={nudge.at!} />}
          {sayNudgeTime(nudge) && (
            <Note part="when" repeats={nudge.repeat !== undefined}>
              {sayNudgeTime(nudge)}
            </Note>
          )}
          {nudge.detail && <Note part="detail">{nudge.detail}</Note>}
        </Row>
      ))}
    </ul>
  );
}

/** Follows the simulated clock, so it's on its own. */
function Until({ at }: { at: number }) {
  const until = useSim((s) => sayUntil(at, s.world.now));
  return <span className="drawer-until">{until}</span>;
}

function Why({ nudge }: { nudge: Nudge }) {
  const asked = useSim((s) => askedFor(s.world.messages, nudge.messageId));
  return (
    <>
      {asked ? <Said>{asked}</Said> : <p className="drawer-note">Part of the sample.</p>}
      <div className="drawer-acts">
        <ShowInThread messageId={nudge.messageId} />
        {nudge.status !== "done" && (
          <button type="button" className="drawer-act" data-tone="stop" onClick={() => sim().cancelNudge(nudge.key)}>
            Cancel
          </button>
        )}
      </div>
    </>
  );
}
