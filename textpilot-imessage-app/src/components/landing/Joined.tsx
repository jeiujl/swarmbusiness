"use client";

import { useEffect, useRef } from "react";
import { Bubble } from "@/components/ui/Bubble";
import { cn } from "@/lib/cn";
import { goToShare } from "@/lib/share/open";
import { useHug } from "./useHug";
import { useJoin, type JoinSource } from "./join";

/**
 * What takes the form's place once there is an answer. Beside the phone it's two
 * lines, no taller than the form, so nothing on that screen moves. At the end of
 * the page there's room to do it properly: the address goes out as a text, and
 * this is what comes back.
 */
export function Joined({ source, className }: { source: JoinSource; className?: string }) {
  const answer = useRef<HTMLDivElement>(null);
  const { status, email } = useJoin();
  const mine = useJoin((s) => s.source === source);
  const saved = status === "saved";

  // The field that was just used is gone, so focus moves to what took its place.
  useEffect(() => {
    if (mine) answer.current?.focus({ preventScroll: true });
  }, [mine]);
  useHug(answer);

  const region = { ref: answer, tabIndex: -1, role: mine ? "status" : undefined };

  if (source === "waitlist") {
    return (
      <div {...region} className={cn("landing-joined-thread outline-none", className)} data-fresh={mine}>
        <Bubble>{email}</Bubble>
        <Bubble side="left" tone="gray">
          {saved ? "You’re on the list. I’ll write to you there when it’s your turn." : "This demo isn’t connected to a list, so I didn’t keep that. You can still text me here."}
        </Bubble>
        <Bubble as="button" tone="tint" className="landing-try" onClick={goToShare}>
          {saved ? "bring a friend" : "show a friend"}
        </Bubble>
      </div>
    );
  }

  return (
    <div {...region} className={cn("landing-joined outline-none", className)}>
      <p className="text-body font-medium text-ink">{saved ? "You’re on the list." : "This demo isn’t connected to a list."}</p>
      <p className="text-small text-ink-2">
        {saved ? "We’ll write when it’s your turn." : "Nothing was saved. You can still"}{" "}
        <button type="button" onClick={goToShare} className="landing-link">
          {saved ? "Bring a friend" : "show a friend."}
        </button>
      </p>
    </div>
  );
}
