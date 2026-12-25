"use client";

import { knownFirstName } from "@/components/lead";
import { useFill } from "@/lib/store";
import type { Lead, SequenceStep } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Fills a step in for somebody whose name we may not know: "Hi there", "Call Scottsdale, AZ". */
export function useStepFill(channel: SequenceStep["channel"], person?: Lead) {
  const fill = useFill();
  return (text: string) => {
    if (!person || knownFirstName(person.name)) return fill(text, person);
    return fill(text.replaceAll("{first}", channel === "call_task" ? person.name : "there"), person);
  };
}

/**
 * What one step says to somebody. A text or an email is drawn as the message they get.
 * A call is a note to the team and never leaves the building, so it has no bubble.
 */
export function StepWords({
  step: { channel, subject, body },
  person,
  isQuiet = false,
}: {
  step: Pick<SequenceStep, "channel" | "subject" | "body">;
  person?: Lead;
  /** For a step that did not go out. */
  isQuiet?: boolean;
}) {
  const fill = useStepFill(channel, person);
  const words = fill(body);
  if (channel === "call_task") {
    return (
      <p className={cn("max-w-[34rem] text-base text-pretty", isQuiet ? "text-ink-3" : "text-ink-2")}>
        {words}
      </p>
    );
  }
  return (
    <div
      className={cn(
        "w-fit max-w-[min(100%,34rem)] rounded-lg border text-base break-words",
        isQuiet ? "border-line text-ink-3" : "border-line-strong",
      )}
    >
      {channel === "email" && (
        <p className="border-b border-inherit px-3 py-2 font-medium">{fill(subject ?? "")}</p>
      )}
      <p className="px-3 py-2 whitespace-pre-wrap">{words}</p>
    </div>
  );
}
