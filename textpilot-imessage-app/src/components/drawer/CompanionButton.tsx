"use client";

// STUB
import { sim } from "@/lib/sim/store";

export function CompanionButton({ className }: { className?: string }) {
  return <button type="button" className={className} onClick={() => sim().setDrawer(true)}>What it remembers</button>;
}
