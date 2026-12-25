"use client";

import type { ReactNode } from "react";
import { useSim } from "@/lib/sim/store";

/** Knows one thing: whether the companion is out, so the words and the phone can make room for it. */
export function HeroStage({ children }: { children: ReactNode }) {
  const tray = useSim((s) => s.tray);
  return (
    <section id="top" className="landing-hero-band" data-tray={tray}>
      <div className="landing-hero">{children}</div>
    </section>
  );
}
