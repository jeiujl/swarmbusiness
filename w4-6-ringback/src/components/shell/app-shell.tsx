import type { ReactNode } from "react";

export function AppShell({ children }: { children: ReactNode }) {
  return <main className="p-6">{children}</main>;
}
