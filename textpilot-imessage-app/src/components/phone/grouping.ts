import { fmtTime } from "@/lib/sim/clock";
import { isEmojiOnly } from "@/lib/sim/text";
import type { Message } from "@/lib/sim/types";

/** The space above a message, by what comes before it. */
export type Gap = "first" | "same" | "other" | "after-marker" | "time" | "memory";

export type Placed = {
  message: Message;
  gap: Gap;
  /** Only the last bubble before the other person speaks has a tail. */
  tail: boolean;
  /** "Delivered" or "Read 9:41 AM", under the last text that was sent. */
  receipt: { word: string; time?: string } | null;
};

const bare = (m: Message) => m.kind === "text" && isEmojiOnly(m.text);

export function place(messages: Message[]): Placed[] {
  const lastSent = messages.findLastIndex((m) => m.from === "me");
  return messages.map((message, i) => {
    const before = messages[i - 1];
    const after = messages[i + 1];
    const together = (m: Message | undefined) => m !== undefined && m.kind !== "marker" && m.from === message.from;

    let gap: Gap;
    if (!before) gap = "first";
    else if (message.kind === "marker") gap = message.tone;
    else if (before.kind === "marker") gap = "after-marker";
    else gap = together(before) ? "same" : "other";

    return {
      message,
      gap,
      tail: message.kind !== "marker" && !bare(message) && !(together(after) && !bare(after)),
      receipt:
        i !== lastSent || !message.status
          ? null
          : message.status === "read"
            ? { word: "Read", time: fmtTime(message.at) }
            : { word: "Delivered" },
    };
  });
}
