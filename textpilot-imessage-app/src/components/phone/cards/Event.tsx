import { DAYS, fmtDay, fmtRange, fmtTime, sameDay, sayRepeat, weekday } from "@/lib/sim/clock";
import { joinNames } from "@/lib/sim/text";
import type { EventCard, SimTime } from "@/lib/sim/types";
import { Off, Repeats, Tick } from "./marks";
import { Foot, Fresh, type Standing } from "./parts";

const STANDING: Record<EventCard["state"], Standing> = {
  added: { tone: "good", mark: <Tick />, text: "On your calendar" },
  moved: { tone: "good", mark: <Tick />, text: "Moved" },
  cancelled: { tone: "off", mark: <Off />, text: "Off your calendar" },
};

/** A leaf from the Calendar icon: the weekday in red, the date under it. */
function Leaf({ day, old = false }: { day: SimTime; old?: boolean }) {
  return (
    <span className="phone-leaf" data-old={old || undefined} aria-hidden="true">
      <b>{DAYS[weekday(day)].slice(0, 3)}</b>
      <i>{new Date(day).getUTCDate()}</i>
    </span>
  );
}

export function Event({ card: c, now }: { card: EventCard; now: SimTime }) {
  const moved = c.state === "moved" && c.was !== undefined;
  const when = `${fmtDay(c.start, now)}, ${fmtRange(c.start, c.end)}`;
  return (
    <>
      <div className="phone-card-body phone-event">
        <div className="phone-leaves">
          {moved && !sameDay(c.was!, c.start) && <Leaf day={c.was!} old />}
          <Leaf day={c.start} />
        </div>
        <div>
          <p className="phone-card-title phone-event-title">{c.title}</p>
          {moved && (
            <p className="phone-card-note phone-event-was">
              <s>{`${sameDay(c.was!, c.start) ? "" : `${fmtDay(c.was!, now)}, `}${fmtTime(c.was!)}`}</s>
            </p>
          )}
          <p className="phone-card-text phone-event-when">
            <Fresh on={when}>{when}</Fresh>
          </p>
          {c.repeat && (
            <p className="phone-card-note phone-event-repeat">
              <Repeats size={13} />
              {sayRepeat(c.repeat, c.start)}
            </p>
          )}
          {c.place && <p className="phone-card-note">{c.place}</p>}
          {c.people && c.people.length > 0 && <p className="phone-card-note">With {joinNames(c.people)}</p>}
        </div>
      </div>
      <Foot {...STANDING[c.state]} />
    </>
  );
}
