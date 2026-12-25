"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { arrivedFrom } from "@/lib/share/referral";
import "./share.css";

const Studio = dynamic(() => import("./Studio"), { ssr: false, loading: () => <div className="share-waiting" /> });

/**
 * Turns the conversation into something worth posting. The page only pays for
 * it on the way there: until the studio is nearly in view this is an empty box
 * of the right size.
 */
export function ShareStudio() {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    // Someone's link may have brought them. Note it now, before they wander off this address.
    arrivedFrom();
    const sight = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setNear(true);
        sight.disconnect();
      },
      { rootMargin: "900px 0px" },
    );
    sight.observe(box.current!);
    return () => sight.disconnect();
  }, []);

  return (
    <div ref={box} className="share-shell">
      {near ? <Studio /> : <div className="share-waiting" />}
    </div>
  );
}
