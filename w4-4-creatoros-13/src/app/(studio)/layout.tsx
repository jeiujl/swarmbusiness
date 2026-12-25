import { Suspense, type ReactNode } from "react";
import { StudioShell } from "@/components/studio/shell";

export default function StudioLayout({ children }: { children: ReactNode }) {
  return (
    <StudioShell>
      {/* Only seen with an engine that has to wait for an answer. The built-in one never does. */}
      <Suspense fallback={<p className="text-lg text-graphite">Drafting…</p>}>{children}</Suspense>
    </StudioShell>
  );
}
