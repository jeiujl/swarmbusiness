"use client";

import { Button } from "@/components/ui/button";
import { DownloadButton } from "@/components/ui/copy-button";
import { DraftOnlyBadge } from "@/components/ui/draft-label";
import { display, mono, sans } from "./fonts";
import "./globals.css";

/** The last resort, for when the frame around the pages breaks. It gets no help from the layout. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <body>
        <title>The studio stopped working | CreatorOS 13</title>
        <main className="mx-auto max-w-[40rem] px-4 py-14">
          <DraftOnlyBadge className="w-fit" />
          <h1 className="mt-9 text-3xl lg:text-4xl">The studio stopped working</h1>
          <p className="mt-3 text-lg text-graphite">
            Your work is saved in this browser. Try again first. If that doesn’t help, save a copy of it and start fresh.
          </p>
          <div className="mt-7 flex flex-wrap gap-2">
            <Button look="primary" onClick={() => retry()}>
              Try again
            </Button>
            <DownloadButton
              filename="creatoros-saved-work.json"
              type="application/json"
              label="Save a copy of my work"
              content={() => JSON.stringify({ ...localStorage }, null, 2)}
            />
            <Button
              onClick={() => {
                localStorage.clear();
                window.location.reload();
              }}
            >
              Clear it and start fresh
            </Button>
          </div>
        </main>
      </body>
    </html>
  );
}
