import type { ReactNode } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { WorkspaceGate } from "@/components/shell/workspace-gate";

export default function DeskLayout({ children }: { children: ReactNode }) {
  return (
    <WorkspaceGate>
      <AppShell>{children}</AppShell>
    </WorkspaceGate>
  );
}
