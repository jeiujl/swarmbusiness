"use client";

import { useEffect } from "react";
import { toast } from "@/components/ui";
import { useRemembering } from "@/lib/saved";

/** Mounted once, by the shell. Says once that work will not be there next time. */
export function MemoryNotice() {
  const noRoom = useRemembering((s) => s.noRoom);
  useEffect(() => {
    if (!noRoom) return;
    toast({
      tone: "check",
      title: "This browser has no room to remember your work",
      body: "It stays until you close this tab.",
    });
  }, [noRoom]);
  return null;
}
