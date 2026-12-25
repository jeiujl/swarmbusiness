"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { sim, useSim } from "@/lib/sim/store";
import { SPRING } from "./arrive";
import { boot } from "./boot";
import { useSmallScreen } from "./media";
import { Messages } from "./Messages";
import { openToType } from "./open";
import { PhoneFrame } from "./PhoneFrame";
import { prefersCalm } from "./spring";
import { StatusBar } from "./StatusBar";

/** Long enough to have looked at the phone, short enough not to have looked away. */
const DEMO_AFTER = 1200;
/** Less of the phone than this and the thread is better off in the dock. */
const ENOUGH = 0.35;

/** This is the only conversation on the phone, so there is nothing to go back to. It gives a little and stays. */
function giveALittle(phone: HTMLElement | null) {
  if (prefersCalm()) return;
  phone
    ?.querySelector(".phone-main")
    ?.animate([{ transform: "none", easing: "ease-out" }, { transform: "translateX(18px)", offset: 0.2, easing: SPRING }, { transform: "none" }], 560);
}

/**
 * The phone in the hero, and it works. Left alone it texts itself once, to show
 * how it's done. The first thing the visitor does puts them in charge.
 */
export function LivePhone({ className }: { className?: string }) {
  const phone = useRef<HTMLDivElement>(null);
  const small = useSmallScreen();
  const now = useSim((s) => s.world.now);
  /** Another thread is open and has the floor. */
  const elsewhere = useSim((s) => s.immersive || s.dock);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    boot();
    let demo: ReturnType<typeof setTimeout> | undefined;
    const quiet = new URLSearchParams(location.search).get("auto") === "0" || prefersCalm();

    const watch = new IntersectionObserver(
      ([entry]) => {
        const inView = entry.isIntersecting && entry.intersectionRatio >= ENOUGH;
        setSeen(entry.isIntersecting);
        sim().setPhoneInView(inView);
        clearTimeout(demo);
        if (!inView || quiet || sim().touched || sim().world.turn > 0) return;
        demo = setTimeout(() => {
          if (sim().touched || sim().world.turn > 0 || document.hidden) return;
          void sim().typeAndSend("Book dinner for 4 Friday", { scenario: "dinner", auto: true });
        }, DEMO_AFTER);
      },
      { threshold: [0, ENOUGH, 0.7] },
    );
    watch.observe(phone.current!);
    return () => {
      clearTimeout(demo);
      watch.disconnect();
      sim().setPhoneInView(false);
    };
  }, []);

  return (
    <PhoneFrame ref={phone} data-testid="phone" className={cn("phone-live", className)}>
      <Messages surface="phone" live={seen && !elsewhere} glance={small} onOpen={openToType} onBack={() => giveALittle(phone.current)}>
        <StatusBar now={now} />
        <span className="phone-home" aria-hidden="true" />
      </Messages>
    </PhoneFrame>
  );
}
