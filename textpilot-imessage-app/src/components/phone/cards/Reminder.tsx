import { fmtDay, fmtTime, sayRepeat } from "@/lib/sim/clock";
import type { ReminderCard, SimTime } from "@/lib/sim/types";
import { Fresh } from "./parts";

/** What it says under the title: when, until there's something better to say. */
function status(c: ReminderCard, now: SimTime) {
  if (c.state === "done") return "Done";
  if (c.state === "cancelled") return "Cancelled";
  if (c.at === undefined) return c.trigger ?? "";
  return `${c.repeat ? sayRepeat(c.repeat, c.at) : fmtDay(c.at, now)} at ${fmtTime(c.at)}`;
}

export function Reminder({ card: c, now }: { card: ReminderCard; now: SimTime }) {
  const line = status(c, now);
  return (
    <div className="phone-card-body phone-reminder">
      <Dial at={c.at} />
      <div>
        <p className="phone-card-title phone-reminder-title">{c.title}</p>
        <p className="phone-card-text phone-reminder-when">
          <Fresh on={line}>{line}</Fresh>
        </p>
      </div>
    </div>
  );
}

/** A clock set to when you'll hear about it. With no time to show, a bell. When it's done, a tick. */
function Dial({ at }: { at?: SimTime }) {
  const minutes = at === undefined ? 0 : Math.round(at / 60_000) % 720;
  return (
    <svg viewBox="0 0 56 56" width="56" height="56" className="phone-dial" aria-hidden="true" focusable="false">
      <circle cx="28" cy="28" r="28" fill="var(--dial)" />
      {at === undefined ? (
        <path
          d="M28 15.5a9.2 9.2 0 0 0-9.2 9.2c0 7.4-3.3 9.5-3.3 11.5h25c0-2-3.3-4.1-3.3-11.5a9.2 9.2 0 0 0-9.2-9.2ZM24.4 39.6a3.7 3.7 0 0 0 7.2 0Z"
          fill="var(--ios-orange)"
        />
      ) : (
        <>
          {Array.from({ length: 12 }, (_, i) => (
            <path key={i} d={i % 3 ? "M28 4.8v2.4" : "M28 4.6v4.2"} transform={`rotate(${i * 30} 28 28)`} stroke="var(--dial-ink)" strokeWidth={i % 3 ? 1.3 : 2} strokeLinecap="round" opacity={i % 3 ? 0.4 : 0.9} />
          ))}
          <g strokeLinecap="round">
            <path d="M28 28V16.4" stroke="var(--dial-ink)" strokeWidth="3.6" className="phone-dial-hand" style={{ transform: `rotate(${minutes / 2}deg)` }} />
            <path d="M28 28V9.8" stroke="var(--dial-ink)" strokeWidth="2.6" className="phone-dial-hand" style={{ transform: `rotate(${minutes * 6}deg)` }} />
          </g>
          <circle cx="28" cy="28" r="2.9" fill="var(--ios-orange)" />
        </>
      )}
      <g className="phone-dial-done">
        <circle cx="28" cy="28" r="28" fill="var(--ios-green)" />
        <path d="m17.5 28.8 7.2 7.3 14-16" fill="none" stroke="#fff" strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" pathLength={1} />
      </g>
    </svg>
  );
}
