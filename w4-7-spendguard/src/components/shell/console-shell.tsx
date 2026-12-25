"use client";

import { type ReactNode, useEffect } from "react";
import { RequestDrawer } from "@/components/request/request-drawer";
import { toast } from "@/components/ui/toast";
import { waitingList } from "@/lib/analytics";
import { DEMO_NOW } from "@/lib/data/company";
import { useConsole, useConsoleSession, useReviewer } from "@/lib/store";
import { formatClock } from "./demo-clock";
import { ShellFrame } from "./shell-frame";
import { UrlSync } from "./url-sync";

/** The one place where the shell meets the store. It also restores the saved demo once, after the first render. */
export function ConsoleShell({ children }: { children: ReactNode }) {
  useConsoleSession();
  const data = useConsole((state) => state.data);
  const notice = useConsole((state) => state.notice);
  const { switchReviewer, resetDemo, dismissNotice } = useConsole.getState();
  const reviewer = useReviewer();
  const { company, clock, reviewers } = data;

  useEffect(() => {
    if (!notice) return;
    toast({ title: notice });
    dismissNotice();
  }, [notice, dismissNotice]);

  return (
    <ShellFrame
      tenant={company.name}
      zoneLabel={company.timeZoneLabel}
      clock={clock}
      opensAt={DEMO_NOW}
      waitingCount={waitingList(data).length}
      reviewers={reviewers}
      reviewer={reviewer}
      onSwitchReviewer={(reviewerId) => {
        const result = switchReviewer(reviewerId);
        const person = reviewers.find(({ id }) => id === reviewerId);
        if (!result.ok) {
          toast({ title: result.message });
        } else if (person) {
          toast({
            title: `Reviewing as ${person.name}`,
            detail: `${person.title}. Decisions are recorded under this name.`,
          });
        }
      }}
      onReset={() => {
        resetDemo();
        toast({ title: "Demo reset", detail: `Back to ${formatClock(DEMO_NOW, company.timeZoneLabel)}.` });
      }}
    >
      {children}
      <RequestDrawer />
      <UrlSync />
    </ShellFrame>
  );
}
