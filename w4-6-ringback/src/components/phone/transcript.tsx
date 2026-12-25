import { cn } from "@/lib/cn";
import type { ThreadMessage } from "@/lib/types";
import { SimulationNote } from "./simulation-note";
import { Thread } from "./thread";

export interface TranscriptProps {
  messages: readonly ThreadMessage[];
  callerName?: string | null;
  className?: string;
}

/**
 * A finished conversation without the phone around it, for a drawer or beside a record. Prints the
 * time under each text and carries the simulation label, like the phone does.
 */
export function Transcript({ messages, callerName, className }: TranscriptProps) {
  return (
    <div className={cn("flex min-h-0 flex-col bg-steel-50", className)}>
      <Thread messages={messages} callerName={callerName} showTimes />
      <SimulationNote />
    </div>
  );
}
