"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useLayoutEffect } from "react";
import { announceUrlChange } from "@/lib/url-state";

/** Tells `useUrlParam` about addresses that Next changed itself, when a <Link> leads to the same page with other parameters. */
export function UrlSync() {
  return (
    <Suspense fallback={null}>
      <Announcer />
    </Suspense>
  );
}

function Announcer() {
  const params = useSearchParams();
  useLayoutEffect(announceUrlChange, [params]);
  return null;
}
