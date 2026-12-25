import type { ReactNode } from "react";
import { NAME } from "./brand";
import { LogoMark } from "./logo";

/** A page with no shell around it. */
export function StandalonePage({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-10 px-4 py-10">
      <p className="flex items-center gap-2 text-base font-semibold">
        <LogoMark />
        {NAME}
      </p>
      {children}
    </main>
  );
}
