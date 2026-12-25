// STUB
import { Bubble } from "@/components/ui/Bubble";
import type { Message, SimTime } from "@/lib/sim/types";
import { MessageCard } from "./cards/MessageCard";

export function StaticThread({ messages, now, className }: { messages: Message[]; now: SimTime; className?: string }) {
  return (
    <ol className={className}>
      {messages.map((m) => (
        <li key={m.id} className={m.from === "me" ? "text-right" : ""}>
          {m.kind === "text" && <Bubble side={m.from === "me" ? "right" : "left"} tone={m.from === "me" ? "blue" : "gray"}>{m.text}</Bubble>}
          {m.kind === "card" && <MessageCard card={m.card} now={now} />}
        </li>
      ))}
    </ol>
  );
}
