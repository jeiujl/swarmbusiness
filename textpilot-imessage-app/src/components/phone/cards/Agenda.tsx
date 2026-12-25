import type { CSSProperties } from "react";
import { fmtDateShort, fmtDay, fmtRange, fmtTime, HOUR, sameDay } from "@/lib/sim/clock";
import { capitalize } from "@/lib/sim/text";
import type { AgendaCard, AgendaItem, SimTime } from "@/lib/sim/types";
import { clamp } from "../spring";

/** Tall enough for one line of text. Anything shorter than this is drawn at this. */
const LEAST = 25;
/** From this height the time goes under the title instead of beside it. */
const TWO_LINES = 38;
/** The whole day should fit on the screen with the text above it. */
const MOST = 236;

type Block = AgendaItem & { top: number; height: number; lane: number; lanes: number };

const endOf = (i: AgendaItem) => i.end ?? i.at + HOUR / 2;

/** Everything at its real distance from everything else. Things at the same time share the width. */
function lay(items: AgendaItem[]) {
  const first = Math.floor(Math.min(...items.map((i) => i.at)) / HOUR) * HOUR;
  const last = Math.ceil(Math.max(...items.map(endOf)) / HOUR) * HOUR;
  const hours = Math.max(1, (last - first) / HOUR);
  const hour = clamp(MOST / hours, 15, 46);

  const blocks: Block[] = [];
  let group: Block[] = [];
  for (const item of items.toSorted((a, b) => a.at - b.at)) {
    const top = ((item.at - first) / HOUR) * hour;
    const block = { ...item, top, height: Math.max(LEAST, ((endOf(item) - item.at) / HOUR) * hour - 1.5), lane: 0, lanes: 1 };
    if (!group.some((b) => b.top + b.height > top + 0.5)) group = [];
    while (group.some((b) => b.lane === block.lane && b.top + b.height > top + 0.5)) block.lane += 1;
    group.push(block);
    for (const b of group) b.lanes = Math.max(b.lanes, block.lane + 1);
    blocks.push(block);
  }
  const height = Math.max(hours * hour, ...blocks.map((b) => b.top + b.height));
  // On a long day only every second or third hour is written out.
  const every = Math.ceil(20 / hour);
  const lines = Array.from({ length: hours + 1 }, (_, i) => ({ at: first + i * HOUR, top: i * hour, written: i % every === 0 }));
  return { first, hour, height, blocks, lines };
}

export function Agenda({ card: c, now }: { card: AgendaCard; now: SimTime }) {
  const { first, hour, height, blocks, lines } = lay(c.items);
  const day = fmtDay(c.day, now);
  const date = fmtDateShort(c.day);
  const mark = ((now - first) / HOUR) * hour;
  return (
    <div className="phone-card-body">
      <p className="phone-card-line">
        <b className="phone-card-title">{day}</b>
        {day !== date && <span className="phone-card-note">{date}</span>}
      </p>
      <div className="phone-hours" style={{ height }}>
        {lines.map((l) => (
          <i key={l.at} style={{ top: l.top }} data-hour={l.written ? capitalize(fmtTime(l.at, "short")) : undefined} />
        ))}
        <ol>
          {blocks.map((b) => {
            const short = b.height < TWO_LINES;
            return (
              <li
                key={`${b.at}${b.title}`}
                data-key={b.key || undefined}
                data-short={short || undefined}
                style={{ top: b.top, height: b.height, "--lane": b.lane, "--lanes": b.lanes, "--rows": Math.max(1, Math.floor((b.height - 21) / 16)) } as CSSProperties}
              >
                <b>{b.title}</b>
                {/* The hours down the side already say morning or evening. */}
                <span>{short ? fmtTime(b.at, "bare") : b.end ? fmtRange(b.at, b.end) : fmtTime(b.at)}</span>
              </li>
            );
          })}
        </ol>
        {sameDay(now, c.day) && mark >= 0 && mark <= height && <u style={{ top: mark }} aria-hidden="true" />}
      </div>
    </div>
  );
}
