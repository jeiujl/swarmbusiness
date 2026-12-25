import type { CSSProperties } from "react";
import { SITE } from "@/content/site";
import { cn } from "@/lib/cn";
import type { Message, SimTime } from "@/lib/sim/types";
import { place } from "./grouping";
import { MessageBody } from "./MessageBody";
import { Remembered, Stamp } from "./Row";
import { TapbackBadge } from "./Tapback";
import "./messages.css";

/**
 * The same bubbles and cards, only to read. It takes whatever width it is
 * given, and changes in place when it is handed a later version of the thread.
 */
export function StaticThread({ messages, now, className }: { messages: Message[]; now: SimTime; className?: string }) {
  return (
    <ol role="list" className={cn("phone-static", className)}>
      {place(messages).map(({ message: m, gap, tail, receipt }, i) =>
        m.kind === "marker" ? (
          <li key={m.id} className="phone-row phone-marker" data-message-id={m.id} data-kind="marker" data-gap={gap}>
            {m.tone === "time" ? (
              <Stamp text={m.text} />
            ) : (
              <span className="phone-remembered">
                <Remembered text={m.text} />
              </span>
            )}
          </li>
        ) : (
          <li
            key={m.id}
            className="phone-row"
            data-message-id={m.id}
            data-from={m.from}
            data-kind={m.kind}
            data-gap={gap}
            data-tapback={m.tapback ? "" : undefined}
            // About how far down a screen it would be, for browsers that can't tell while scrolling.
            style={{ "--place": (0.3 + ((i + 1) / messages.length) * 0.5).toFixed(2) } as CSSProperties}
          >
            <span className="sr-only">{m.from === "me" ? "You:" : `${SITE.name}:`}</span>
            <div className="phone-hold">
              <MessageBody message={m} tail={tail} now={now} />
              {m.tapback && <TapbackBadge id={m.tapback} by={m.from === "me" ? "pilot" : "me"} />}
            </div>
            {receipt && (
              <div className="phone-receipt" key={receipt.word} data-word={receipt.word}>
                <b>{receipt.word}</b> {receipt.time}
              </div>
            )}
          </li>
        ),
      )}
    </ol>
  );
}
