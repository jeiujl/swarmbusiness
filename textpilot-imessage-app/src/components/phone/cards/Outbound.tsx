import { Bubble } from "@/components/ui/Bubble";
import { cn } from "@/lib/cn";
import { fmtTime } from "@/lib/sim/clock";
import type { OutboundCard } from "@/lib/sim/types";
import { Clock, Off, Pencil, Tick } from "./marks";
import { Face, Foot, Fresh, useLate, useTurns, type Standing } from "./parts";

function standing(c: OutboundCard): Standing {
  switch (c.state) {
    case "draft":
      return { tone: "wait", mark: <Pencil />, text: "Waiting for your yes" };
    case "scheduled":
      return { tone: "wait", mark: <Clock />, text: c.sendAt ? `Sends at ${fmtTime(c.sendAt)}` : "Scheduled" };
    case "sent":
      return { tone: "good", mark: <Tick />, text: "Sent" };
    case "replied":
      return { tone: "good", mark: <Tick />, text: "Answered" };
    case "discarded":
      return { tone: "off", mark: <Off />, text: "Not sent" };
  }
}

/**
 * A message to someone else, as they will see it. It is only a tint until it's
 * sent. Then it is a blue bubble like any other, with whatever they say under it.
 */
export function Outbound({ card: c }: { card: OutboundCard }) {
  const names = c.to.split(/, | and /);
  const sent = c.state === "sent" || c.state === "replied";
  const justSent = useTurns(sent) > 0;
  return (
    <>
      <p className="phone-out-to">
        <span className="phone-out-faces">
          {names.slice(0, 3).map((name) => (
            <Face key={name} name={name} />
          ))}
        </span>
        <span>
          <span className="phone-out-word">To </span>
          {c.to}
        </span>
        {c.via === "email" && <span className="phone-out-via">Email</span>}
      </p>
      <div className="phone-out-thread" data-via={c.via}>
        <Bubble tone={sent ? "blue" : "tint"} tail={sent && c.via === "text"} className="phone-out-body" data-new={justSent || undefined}>
          {c.subject && <b>{c.subject}</b>}
          <Fresh on={c.body} className="phone-out-words">
            <span dir="auto">{c.body}</span>
          </Fresh>
        </Bubble>
        {c.reply && <Reply from={names.length > 1 ? c.reply.from : undefined} text={c.reply.text} />}
      </div>
      <Foot {...standing(c)} />
    </>
  );
}

/** What they said back. Named only when it could have been someone else. */
function Reply({ from, text }: { from?: string; text: string }) {
  const late = useLate();
  return (
    <div className={cn("phone-out-reply", from && "phone-out-named")} data-new={late || undefined}>
      {from && <span>{from}</span>}
      <Bubble side="left" tone="gray">
        {text}
      </Bubble>
    </div>
  );
}
