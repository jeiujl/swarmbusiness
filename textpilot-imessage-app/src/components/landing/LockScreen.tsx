"use client";

import { PhoneFrame } from "@/components/phone/PhoneFrame";
import { PilotMark } from "@/components/ui/PilotMark";
import { at, DAYS, fmtDate, fmtTime, nextWeekday, weekday } from "@/lib/sim/clock";
import { fire } from "@/lib/sim/skills";
import { useSim } from "@/lib/sim/store";
import type { Nudge, SimTime, World } from "@/lib/sim/types";

/** The next thing the visitor asked to be told about, if they have. */
const nextNudge = (w: World): Nudge | undefined =>
  w.nudges.filter((n) => !n.seeded && n.status === "scheduled" && n.at !== undefined).sort((a, b) => a.at! - b.at!)[0];

function sky(t: SimTime): "day" | "dusk" | "night" {
  const hour = new Date(t).getUTCHours();
  return hour >= 7 && hour < 17 ? "day" : hour >= 17 && hour < 19 ? "dusk" : "night";
}

/** The end of the story: a phone in someone's pocket, some time later, with the text that was asked for. */
export function LockScreen() {
  const world = useSim((s) => s.world);
  const nudge = nextNudge(world);
  const when = nudge?.at ?? at(nextWeekday(world.base, 5), 19, 5);
  const words = nudge && fire(world, nudge.key)[0];
  const text = words?.do === "say" ? words.text : "Time to leave for Osteria Lena. Your table’s in 25 minutes.";

  return (
    <figure className="landing-lock">
      <div className="landing-lock-phone" aria-hidden="true">
        <PhoneFrame>
          <div className="landing-lock-screen" data-sky={sky(when)}>
            <p className="landing-lock-date">
              {DAYS[weekday(when)]}, {fmtDate(when)}
            </p>
            <p className="landing-lock-clock">{fmtTime(when, "bare")}</p>
          </div>
        </PhoneFrame>
      </div>
      <div key={nudge?.id ?? "example"} className="landing-push" role="group" aria-label={`A text at ${fmtTime(when)}`}>
        <span className="landing-push-from">
          <PilotMark size={40} />
          <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
            <rect width="24" height="24" rx="6" fill="var(--ios-green)" />
            <path fill="#fff" d="M12 5.2c-4.2 0-7.4 2.7-7.4 6.1 0 2 1.1 3.7 2.9 4.9 0 .9-.4 1.7-1 2.4 1.3 0 2.5-.5 3.4-1.3.7.1 1.4.2 2.1.2 4.2 0 7.4-2.8 7.4-6.2S16.2 5.2 12 5.2Z" />
          </svg>
        </span>
        <div>
          <p>
            <strong>TextPilot</strong>
            <span>now</span>
          </p>
          <p>{text}</p>
        </div>
      </div>
      <figcaption className="sr-only">{nudge ? "This is the next reminder in your own thread." : "An example. Reminders you set in the thread show up here."}</figcaption>
    </figure>
  );
}
