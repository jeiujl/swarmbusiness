"use client";

import { type ReactNode, Suspense, use } from "react";
import { browser } from "react-dom";
import { ShellSkeleton } from "./shell-skeleton";

function BrowserOnly({ children }: { children: ReactNode }) {
  use(browser("The workspace lives in this browser's localStorage."));
  return children;
}

/**
 * The server sends the frame of the app; everything inside renders only in the
 * browser. Code below this point may read localStorage and the clock while
 * rendering without ever disagreeing with server HTML.
 */
export function WorkspaceGate({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <BrowserOnly>{children}</BrowserOnly>
    </Suspense>
  );
}
