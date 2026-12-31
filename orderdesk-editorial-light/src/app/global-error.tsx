"use client";

import { Broken } from "@/components/shell/broken";
import { FONTS } from "./fonts";
import "./globals.css";

/** Takes the place of everything, when what stands around every page broke too. */
export default function GlobalErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en" className={FONTS}>
      <body>
        <title>OrderDesk Pro</title>
        <main className="h-dvh overflow-y-auto bg-paper">
          <Broken onRetry={retry} />
        </main>
      </body>
    </html>
  );
}
