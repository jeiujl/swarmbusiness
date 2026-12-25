"use client";

import { UnsentText } from "@/components/ui/UnsentText";
import { hug } from "./hug";

/** A text you could send, at the size of this page. */
export function Unsent({ text }: { text: string }) {
  return (
    <div ref={hug}>
      <UnsentText text={text} className="drawer-unsent" />
    </div>
  );
}
