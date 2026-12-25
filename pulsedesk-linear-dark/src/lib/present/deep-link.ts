"use client";

import { useEffect, useLayoutEffect } from "react";
import { usePulse } from "@/lib/store/pulse";
import { type DemoLink, demoLinkFor, readDemoLink, withoutDemoParams } from "./links";

/** The link to text to this prospect: the simulator with their name on it, and no script. */
export function prospectLink(): string {
  const { verticalId, prospect } = usePulse.getState();
  return demoLinkFor(window.location.origin, verticalId, prospect);
}

/** Dresses the demo for whoever the address is meant for. Returns what it found there. */
export function applyDemoLink(search: string): DemoLink | null {
  const link = readDemoLink(search);
  if (!link) return null;
  const { setVertical, setProspect } = usePulse.getState();
  if (link.verticalId) setVertical(link.verticalId);
  const { business = "", contact = "", city = "" } = link;
  // All three together, so a new business never keeps the last one's contact.
  if (business || contact || city) setProspect({ business, contact, city });
  return link;
}

/** Reads ?v= &business= &contact= &city= from the address of any page, then tidies it away. */
export function useDeepLink(): void {
  useLayoutEffect(() => {
    applyDemoLink(window.location.search);
  }, []);

  useEffect(() => {
    // Next takes over the history API in an effect of its own, which runs after this one.
    const timer = setTimeout(() => {
      const tidy = withoutDemoParams(window.location.href);
      if (tidy) window.history.replaceState(null, "", tidy);
    });
    return () => clearTimeout(timer);
  }, []);
}
