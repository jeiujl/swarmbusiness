"use client";

import { Display } from "@/components/ui/display";

/** One month of finished work, on paper. */
export function Statement() {
  return (
    <div data-paper className="bg-paper">
      <div className="page pt-32 pb-24">
        <Display as="h1" lines={["Statement of", "finished work"]} />
      </div>
    </div>
  );
}
