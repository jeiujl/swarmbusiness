"use client";

import { useEffect } from "react";
import { sim, useSim } from "@/lib/sim/store";
import { ui } from "@/lib/ui";
import { Announcer } from "./Announcer";
import { boot } from "./boot";
import { Corner } from "./Corner";
import { FullScreen } from "./FullScreen";
import { useSmallScreen } from "./media";
import { Strip } from "./Strip";
import "./dock.css";

/** The thread wherever the big phone isn't: on every page, at every size. */
export function ThreadDock() {
  const small = useSmallScreen();
  const immersive = useSim((s) => s.immersive);

  useEffect(boot, []);

  // The window can be dragged wider, or a tablet turned on its side.
  useEffect(() => {
    if (immersive && !small) sim().setImmersive(false);
  }, [immersive, small]);

  // While the page is typing, the first thing the visitor does puts them in charge.
  useEffect(() => {
    const stop = (e: Event) => {
      if (sim().ghost && !ui().pitch && !(e.type === "keydown" && e.defaultPrevented)) sim().interrupt();
    };
    window.addEventListener("keydown", stop);
    window.addEventListener("pointerdown", stop);
    return () => {
      window.removeEventListener("keydown", stop);
      window.removeEventListener("pointerdown", stop);
    };
  }, []);

  return (
    <>
      {small ? <Strip /> : <Corner />}
      <FullScreen />
      <Announcer />
    </>
  );
}
