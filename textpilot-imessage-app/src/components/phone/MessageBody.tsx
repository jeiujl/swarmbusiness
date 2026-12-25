import { Bubble } from "@/components/ui/Bubble";
import { isEmojiOnly } from "@/lib/sim/text";
import type { Message, SimTime } from "@/lib/sim/types";
import { MessageCard } from "./cards/MessageCard";
import { Photo } from "./Photo";

/**
 * What one message looks like, wherever it is shown. `data-shape` marks the
 * outline that motion works on: the bubble, the photo or the card.
 */
export function MessageBody({ message: m, tail, now }: { message: Exclude<Message, { kind: "marker" }>; tail: boolean; now: SimTime }) {
  const side = m.from === "me" ? "right" : "left";
  if (m.kind === "photo") return <Photo id={m.photo} alt={m.alt} side={side} tail={tail} />;
  if (m.kind === "card") return <MessageCard card={m.card} now={now} tail={tail} />;
  if (isEmojiOnly(m.text)) {
    return (
      <span className="phone-emoji" data-shape="">
        {m.text}
      </span>
    );
  }
  return (
    <Bubble side={side} tone={m.from === "me" ? "blue" : "gray"} tail={tail} data-shape="">
      <span className="phone-text" dir="auto">
        {m.text}
      </span>
    </Bubble>
  );
}
