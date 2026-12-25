"use client";

import { usePulse } from "@/lib/store";

/** Conversations with something nobody has read, of any kind: the inbox shows them all. */
export function useUnreadCount(): number {
  return usePulse((state) => {
    const { leads } = state.workspaces[state.verticalId];
    let count = 0;
    for (const id in leads) if (leads[id].unread > 0) count += 1;
    return count;
  });
}
