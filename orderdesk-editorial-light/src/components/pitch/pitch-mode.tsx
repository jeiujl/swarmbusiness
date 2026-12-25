"use client";

import { Presentation } from "lucide-react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useMemo } from "react";
import { useCommands, type Command } from "@/lib/commands";
import { isTrack } from "@/lib/pitch";
import { FRAME } from "./frame";
import { openPitch, usePitch } from "./pitch-state";

/** The second window. It shows the notes of a show that runs somewhere else. */
const PRESENTER = "/presenter";

/** True while the presenter's notes stand where the rail normally is. */
export const usePresenterDocked = (): boolean => usePitch((s) => s.phase !== "off" && s.notes === "open");

/** Keeps the page from jumping while the show loads. */
function Loading() {
  return usePresenterDocked() ? <div className={FRAME} /> : null;
}

const Show = dynamic(() => import("./show").then((part) => part.Show), { ssr: false, loading: Loading });

async function toggle() {
  if (usePitch.getState().phase === "off") return openPitch();
  const { end } = await import("./director");
  end();
}

/** Mounted once, by the shell. Starts a show from the keyboard, the palette, the person menu or a link. */
export function PitchMode() {
  const pathname = usePathname();
  const on = usePitch((s) => s.phase !== "off");

  // "?pitch=investor". Taken out of the address, so that ending the show and reloading does not start it again.
  useEffect(() => {
    const url = new URL(window.location.href);
    const track = url.searchParams.get("pitch");
    if (track === null || pathname === PRESENTER) return;
    url.searchParams.delete("pitch");
    window.history.replaceState(null, "", url);
    openPitch(isTrack(track) ? track : undefined);
  }, [pathname]);

  useCommands(
    useMemo(
      (): Command[] => [
        {
          id: "pitch.toggle",
          label: on ? "End pitch mode" : "Pitch mode",
          group: "Anywhere",
          keys: "shift+p",
          icon: Presentation,
          keywords: ["present", "demo", "sales", "cold", "call", "investor", "script", "show"],
          run: () => void toggle(),
        },
      ],
      [on],
    ),
  );

  return on && pathname !== PRESENTER ? <Show /> : null;
}
