import { fmtTime } from "@/lib/sim/clock";
import type { BriefingCard, SimTime } from "@/lib/sim/types";
import { Sky } from "./Sky";

export function Briefing({ card: c, now }: { card: BriefingCard; now: SimTime }) {
  const { weather: w } = c;
  return (
    <>
      <div className="phone-card-art phone-weather">
        <Sky icon={w.icon} />
        <p className="phone-weather-now">{w.now}°</p>
        <p className="phone-weather-text">{w.text}</p>
        <p className="phone-weather-range">
          High {w.high}°, low {w.low}°
        </p>
      </div>
      {c.items.length > 0 && (
        <ol className="phone-day">
          {c.items.map((item) => (
            <li key={`${item.at}${item.title}`} data-key={item.key || undefined} data-over={(item.end ?? item.at) <= now || undefined}>
              <time>{fmtTime(item.at)}</time>
              <p>
                <b>{item.title}</b>
                {item.note && <span>{item.note}</span>}
              </p>
            </li>
          ))}
        </ol>
      )}
      {c.todo.length > 0 && (
        <ul className="phone-todo" aria-label="To do">
          {c.todo.map((title) => (
            <li key={title}>
              <i aria-hidden="true" />
              {title}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
