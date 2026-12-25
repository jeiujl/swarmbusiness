"use client";

import { useEffect } from "react";
import { Logomark } from "@/components/shell/logomark";
import { Button } from "@/components/ui/button";
import { barlow, inter, robotoMono } from "@/lib/fonts";
import "./globals.css";

/** Every key the demo keeps in this browser starts with this. */
const STORAGE_PREFIX = "ringback:";

/**
 * Clears saved demo state by hand. The store may be the thing that broke, so this page does not load
 * it or anything built on it.
 */
function startOver() {
  try {
    for (const key of Object.keys(window.localStorage)) {
      if (key.startsWith(STORAGE_PREFIX)) window.localStorage.removeItem(key);
    }
  } catch {
    // Storage is blocked, so there was nothing saved to clear.
  }
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- the app is down, so only a full page load will do
  window.location.assign("/");
}

export default function GlobalError({ error }: { error: unknown }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en" className={`${barlow.variable} ${inter.variable} ${robotoMono.variable}`}>
      <body>
        <title>RingBack stopped | RingBack</title>
        <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center px-6 py-12">
          <Logomark className="size-14" />
          <h1 className="mt-6 text-3xl md:text-4xl">The whole line went down.</h1>
          <p className="mt-2 max-w-[62ch] text-md text-steel-300">
            RingBack hit an error it could not get past. Try again first. If that does not work,
            start over: it clears what this browser saved and opens the demo fresh.
          </p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            {/* The framework's own retry only renders again. A script that failed to load stays failed. */}
            <Button variant="primary" onClick={() => window.location.reload()}>
              Try again
            </Button>
            <Button onClick={startOver}>Start over</Button>
          </div>
        </main>
      </body>
    </html>
  );
}
