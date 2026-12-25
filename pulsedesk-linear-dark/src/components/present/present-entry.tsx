"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { usePresentation } from "@/lib/present";
import { applyDemoLink } from "@/lib/present/deep-link";
import { ROUTES } from "@/lib/routes";
import { usePulse } from "@/lib/store";

/**
 * /present?v=medspa&business=...&contact=...&city=... is the caller's bookmark for
 * one prospect. It dresses the demo and opens the pitch, ready to start.
 */
export function PresentEntry() {
  const router = useRouter();
  useEffect(() => {
    const { verticalId, prospect } = usePulse.getState();
    const link = applyDemoLink(window.location.search);
    const isNewProspect =
      link !== null &&
      ((link.verticalId ?? verticalId) !== verticalId ||
        (link.business ?? prospect.business) !== prospect.business);
    // The last prospect's test leads have no place in front of the next one.
    if (isNewProspect) usePulse.getState().resetVertical();
    usePresentation.getState().start();
    router.replace(ROUTES.overview);
  }, [router]);
  return null;
}
