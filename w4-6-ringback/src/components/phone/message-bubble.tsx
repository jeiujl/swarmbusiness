import { ImageIcon } from "lucide-react";
import { Fragment } from "react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { splitByKeywords } from "@/lib/keywords";
import { formatTime } from "@/lib/time";
import type { ThreadMessage } from "@/lib/types";
import { Lamp } from "../ui/lamp";

export interface MessageBubbleProps {
  message: ThreadMessage;
  /** The caller's name for screen readers. "Caller" when unknown. */
  callerName?: string | null;
  /** Prints the time under the bubble, for reading back an old conversation. */
  showTime?: boolean;
  /** Plays the arrival. Leave it off for messages that were there already. */
  arriving?: boolean;
  /** For the system note that opens a thread. Puts the red lamp of the missed call beside it. */
  missedCall?: boolean;
}

/** One text. RingBack is on the left with an orange edge, the caller on the right in navy. */
export function MessageBubble({
  message,
  callerName,
  showTime = false,
  arriving = false,
  missedCall = false,
}: MessageBubbleProps) {
  const { from, text, at, keywords = [], photo } = message;

  if (from === "system") {
    return (
      <p
        className={cn(
          "flex max-w-[92%] items-baseline gap-1.5 self-center text-center text-xs text-steel-500",
          arriving && "animate-message",
        )}
      >
        {missedCall && <Lamp tone="red" size="sm" className="translate-y-px" />}
        {text}
      </p>
    );
  }

  const ours = from === "ringback";
  return (
    <div
      className={cn(
        "flex max-w-[88%] flex-col gap-1",
        ours ? "items-start self-start" : "items-end self-end",
        arriving && "animate-message",
      )}
    >
      <span className="sr-only">{ours ? "RingBack:" : `${callerName ?? "Caller"}:`}</span>
      {photo && <PhotoCard caption={photo} />}
      {text && (
        <p
          className={cn(
            "px-3 py-2 text-base leading-[1.4] [overflow-wrap:anywhere]",
            ours
              ? "rounded-l-md rounded-r-bubble border border-l-3 border-steel-200 border-l-hivis bg-white"
              : "rounded-bubble rounded-br-md bg-navy-800 text-white",
          )}
        >
          {splitByKeywords(text, keywords).map((part, index) =>
            part.match && !part.match.negated ? (
              <mark
                key={index}
                className="rounded-xs bg-emergency box-decoration-clone px-1 py-px font-medium text-white"
              >
                {part.text}
              </mark>
            ) : (
              <Fragment key={index}>{keepTogether(part.text)}</Fragment>
            ),
          )}
        </p>
      )}
      {showTime && (
        <time dateTime={at} className="px-1 font-mono text-xs text-steel-500">
          {formatTime(at)}
        </time>
      )}
    </div>
  );
}

/** "8:30 PM" and "NL-4131" each read as one word, so neither may split across two lines. */
const ONE_WORD = /(\d{1,2}:\d{2} [AP]M|[A-Z]{2}-\d{4})/;

function keepTogether(text: string): ReactNode[] {
  // Splitting on a captured group puts every match at an odd index.
  return text.split(ONE_WORD).map((part, index) =>
    index % 2 === 0 ? (
      part
    ) : (
      <span key={index} className="whitespace-nowrap">
        {part}
      </span>
    ),
  );
}

/** Stands in for a photo the caller attached. The caption says what the picture shows. */
function PhotoCard({ caption }: { caption: string }) {
  return (
    <figure className="w-52 max-w-full overflow-hidden rounded-bubble rounded-br-md border border-navy-800 bg-navy-800 text-white">
      <div aria-hidden="true" className="grid h-24 place-items-center bg-steel-200 text-steel-500">
        <ImageIcon strokeWidth={1.6} className="size-8" />
      </div>
      <figcaption className="px-3 py-2 text-sm leading-snug">
        <span className="sr-only">Photo: </span>
        {caption}
      </figcaption>
    </figure>
  );
}
