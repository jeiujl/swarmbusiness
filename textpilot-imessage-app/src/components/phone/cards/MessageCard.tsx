// STUB
import { summarize } from "@/lib/sim/summary";
import type { Card, SimTime } from "@/lib/sim/types";

export function MessageCard({ card, now }: { card: Card; now: SimTime }) {
  const s = summarize(card, now);
  return (
    <div data-card={card.kind} data-state={"state" in card ? card.state : undefined} className="rounded-[18px] bg-ios-bg-2 p-4 text-[15px]">
      <strong>{s.title}</strong>
      {s.lines.map((x, i) => <p key={i}>{x}</p>)}
      {s.status && <p>{s.status}</p>}
    </div>
  );
}
