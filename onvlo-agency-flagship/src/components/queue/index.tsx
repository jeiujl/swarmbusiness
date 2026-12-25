"use client";

import { Display } from "@/components/ui/display";

/** The review desk: every open job, and the few seconds of judgement each one needs. */
export function ReviewDesk() {
  return (
    <div className="page pt-32 pb-24">
      <Display as="h1" lines={["The review desk"]} />
    </div>
  );
}
