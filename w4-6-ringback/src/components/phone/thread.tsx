"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { ThreadMessage } from "@/lib/types";
import { MessageBubble } from "./message-bubble";
import { TypingDots } from "./typing-dots";

/** How far from the bottom still counts as reading the latest message. */
const NEAR_PX = 72;

export interface ThreadProps {
  messages: readonly ThreadMessage[];
  /** Whose dots to show under the last message. */
  typing?: "ringback" | "caller" | null;
  callerName?: string | null;
  /** Prints the time under every bubble. */
  showTimes?: boolean;
  /** Shown while there are no messages. */
  empty?: ReactNode;
  className?: string;
}

/**
 * The conversation, oldest first. New messages scroll the thread and never the page, and only while
 * the reader is already at the bottom.
 */
export function Thread({
  messages,
  typing = null,
  callerName,
  showTimes = false,
  empty,
  className,
}: ThreadProps) {
  const log = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const lastId = messages.at(-1)?.id;

  // What was here on the first paint did not just arrive, so it does not animate in.
  const [settled] = useState(() => new Set(messages.map((message) => message.id)));

  useLayoutEffect(() => {
    const element = log.current;
    if (element && following.current) element.scrollTop = element.scrollHeight;
  }, [lastId, messages.length, typing]);

  // The frame can change height under the thread, for example when a phone is turned.
  useEffect(() => {
    const element = log.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (following.current) element.scrollTop = element.scrollHeight;
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={log}
      role="log"
      aria-live="polite"
      aria-label={callerName ? `Text conversation with ${callerName}` : "Text conversation"}
      tabIndex={0}
      onScroll={(event) => {
        const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
        following.current = scrollHeight - scrollTop - clientHeight < NEAR_PX;
      }}
      className={cn(
        "scroll-thin relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-3 py-3 focus-visible:-outline-offset-4",
        className,
      )}
    >
      {/* Short conversations sit at the bottom, like on a real phone. */}
      <div className="mt-auto flex flex-col gap-2">
        {messages.length === 0 && !typing
          ? empty
          : messages.map((message, index) => (
              <MessageBubble
                key={message.id}
                message={message}
                callerName={callerName}
                showTime={showTimes && message.from !== "system"}
                arriving={!settled.has(message.id)}
                missedCall={index === 0}
              />
            ))}
        {typing && <TypingDots from={typing} />}
      </div>
    </div>
  );
}
