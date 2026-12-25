"use client";

import { UnsentText } from "@/components/ui/UnsentText";

/** An empty section: what goes here, and a text that puts something in it. */
export function Try({ text, children }: { text: string; children: string }) {
  return (
    <div className="drawer-try" data-flow>
      <p className="drawer-note">{children}</p>
      <UnsentText text={text} className="drawer-unsent" />
    </div>
  );
}
