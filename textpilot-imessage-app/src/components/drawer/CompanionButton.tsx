"use client";

// STUB
import { showCompanion } from "@/lib/sim/page";

export function CompanionButton({ className }: { className?: string }) {
  return <button type="button" className={className} onClick={() => showCompanion()}>What it remembers</button>;
}
