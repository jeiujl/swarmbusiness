import { fmtDay, fmtRange } from "@/lib/sim/clock";
import type { PrepCard, SimTime } from "@/lib/sim/types";
import { Clock } from "./marks";
import { Face, Words } from "./parts";

/** One page for the minute before a call: who, what happened, what's coming, and what to say. */
export function Prep({ card: c, now }: { card: PrepCard; now: SimTime }) {
  const when = `${fmtDay(c.start, now)}, ${fmtRange(c.start, c.end)}`;
  const notes = c.sections.slice(0, -1);
  const move = c.sections.at(-1);
  return (
    <div className="phone-card-body phone-prep">
      <p className="phone-prep-when">
        <Clock size={14} />
        <span>
          <Words>{when}</Words>
        </span>
      </p>
      <p className="phone-prep-title">{c.title}</p>
      <ul className="phone-prep-who">
        {c.people.map((p) => (
          <li key={p.name}>
            <Face name={p.name} size={34} />
            <p>
              <b>{p.name}</b>
              <span>{p.role}</span>
            </p>
          </li>
        ))}
      </ul>
      <dl>
        {notes.map((s) => (
          <div key={s.label}>
            <dt>{s.label}</dt>
            <dd>{s.text}</dd>
          </div>
        ))}
        {move && (
          <div className="phone-prep-move">
            <dt>{move.label}</dt>
            <dd>{move.text}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}
