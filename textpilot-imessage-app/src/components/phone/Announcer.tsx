"use client";

import { useEffect, useState } from "react";
import { SITE } from "@/content/site";
import { useSim } from "@/lib/sim/store";
import { describe } from "@/lib/sim/summary";

type Line = { id: string; text: string };

/**
 * Reads out what comes in, once, whichever thread is open. It says nothing about
 * a conversation that was already there, or one the page is having with itself.
 */
export function Announcer() {
  const [lines, setLines] = useState<Line[]>([]);

  useEffect(() => {
    return useSim.subscribe((s, was) => {
      if (s.world.messages === was.world.messages || !was.ready || !s.touched) return;
      const known = new Set(was.world.messages.map((m) => m.id));
      const fresh = s.world.messages.filter((m) => !known.has(m.id));
      // Starting over isn't news either.
      if (!s.world.turn) return setLines([]);
      const heard = fresh.filter((m) => m.from === "pilot").map((m) => ({ id: m.id, text: m.kind === "marker" ? describe(m, s.world.now) : `${SITE.name}: ${describe(m, s.world.now)}` }));
      if (heard.length) setLines((all) => [...all, ...heard].slice(-4));
    });
  }, []);

  return (
    <div className="sr-only" aria-live="polite" aria-relevant="additions">
      {lines.map((l) => (
        <p key={l.id}>{l.text}</p>
      ))}
    </div>
  );
}
