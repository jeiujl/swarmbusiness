"use client";

import { Reply } from "lucide-react";
import { Button } from "@/components/ui";
import { writeBack } from "@/components/workbench/bench";
import { useOrder } from "@/lib/store";
import { writerOf } from "./reply";

/** Whoever wrote it knows. Opens one message with every open question on the order. */
export function AskWriter({ n, first = false }: { n: number; /** It is the answer to try first. */ first?: boolean }) {
  const open = useOrder();
  const writer = open && writerOf(open);
  const label = writer ? `Ask ${writer}` : "Write back";
  return (
    <Button
      size="sm"
      variant={first ? "secondary" : "quiet"}
      icon={<Reply className="size-3.5" />}
      aria-label={`${label} about line ${n}`}
      onClick={writeBack}
    >
      {label}
    </Button>
  );
}
