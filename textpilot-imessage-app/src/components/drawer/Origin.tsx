"use client";

import { Bubble } from "@/components/ui/Bubble";
import { showThread } from "@/lib/sim/page";
import { sim } from "@/lib/sim/store";
import { hug } from "./hug";

/** The visitor's own words, the way they looked when they were sent. */
export function Said({ children }: { children: string }) {
  return (
    <div ref={hug} className="drawer-said">
      <Bubble>{children}</Bubble>
    </div>
  );
}

/** Goes to the message a row came from. As a sheet the companion is in the way, so it leaves first. */
function showInThread(messageId: string) {
  sim().setDrawer(false);
  showThread();
  sim().focusMessage(messageId);
}

export function ShowInThread({ messageId }: { messageId: string | undefined }) {
  if (!messageId) return null;
  return (
    <button type="button" className="drawer-act" onClick={() => showInThread(messageId)}>
      Show in thread
    </button>
  );
}
