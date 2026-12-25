import type { Metadata } from "next";
import { Suspense } from "react";
import { RunLoading, RunView } from "@/components/inbox/run/run-view";

export const metadata: Metadata = { title: "Morning run" };

export default function MorningRunPage() {
  return (
    <Suspense fallback={<RunLoading />}>
      <RunView />
    </Suspense>
  );
}
