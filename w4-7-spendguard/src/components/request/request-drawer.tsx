"use client";

import { usePathname } from "next/navigation";
import { Drawer } from "@/components/ui/drawer";
import { useConsole } from "@/lib/store";
import { formatTime, formatWeekday } from "@/lib/time";
import { closeRequest, useOpenRequestId } from "./open-request";
import { RequestDetail } from "./request-detail";

/**
 * Shows the request named in the address over whatever page the person is on. The shell mounts it once. The review
 * queue shows the same request in its own pane, so the drawer stays closed there.
 */
export function RequestDrawer() {
  const pathname = usePathname();
  const requestId = useOpenRequestId();
  const request = useConsole((state) => (requestId ? state.data.requests[requestId] : undefined));
  const isOpen = requestId !== null && pathname !== "/queue";

  return (
    <Drawer
      open={isOpen}
      onClose={closeRequest}
      title={request?.item ?? "Request not found"}
      meta={request ? `${request.id}, ${formatWeekday(request.submittedAt)}, ${formatTime(request.submittedAt)}` : undefined}
    >
      {request ? (
        <RequestDetail requestId={request.id} layout="drawer" />
      ) : (
        <p className="text-ink-2">
          Nothing in this demo has the id {requestId}. If it arrived during an earlier run, resetting the demo removed it.
        </p>
      )}
    </Drawer>
  );
}
