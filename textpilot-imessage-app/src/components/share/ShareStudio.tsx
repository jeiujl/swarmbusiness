"use client";

import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import { arrivedFrom } from "@/lib/share/referral";
import "./share.css";

/** Resolves to nothing when it can't be fetched. Left to throw, that would take the whole page down with it. */
const fetchStudio = (): Promise<ComponentType | null> =>
  import("./Studio").then(
    (loaded) => loaded.default,
    () => null,
  );

/**
 * Turns the conversation into something worth posting. The page only pays for
 * it on the way there: until the studio is nearly in view this is an empty box
 * of the right size.
 */
export function ShareStudio() {
  const box = useRef<HTMLDivElement>(null);
  const [Studio, setStudio] = useState<ComponentType | null>(null);
  const [trouble, setTrouble] = useState<"stuck" | "trying" | null>(null);

  const load = useCallback(async () => {
    const studio = await fetchStudio();
    if (studio) setStudio(() => studio);
    else setTrouble("stuck");
  }, []);

  const retry = useCallback(() => {
    setTrouble("trying");
    void load();
  }, [load]);

  useEffect(() => {
    // Someone's link may have brought them. Note it now, before they wander off this address.
    arrivedFrom();
    const sight = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        void load();
        sight.disconnect();
      },
      { rootMargin: "900px 0px" },
    );
    sight.observe(box.current!);
    return () => sight.disconnect();
  }, [load]);

  useEffect(() => {
    if (trouble !== "stuck") return;
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [trouble, retry]);

  return (
    <div ref={box} className="share-shell">
      {Studio ? (
        <Studio />
      ) : (
        trouble && (
          <div className="share-lost">
            <p role="status" className="text-body">
              The studio didn’t load. Check your connection and try again, or reload the page. Your conversation will still be here.
            </p>
            <button type="button" className="share-lost-button" onClick={() => trouble === "stuck" && retry()}>
              {trouble === "stuck" ? "Try again" : "Trying"}
            </button>
          </div>
        )
      )}
      <noscript>
        <p className="text-body text-ink-2">Making a picture or a clip needs JavaScript, which is off in this browser.</p>
      </noscript>
    </div>
  );
}
