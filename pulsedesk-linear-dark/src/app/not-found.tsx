import type { Metadata } from "next";
import Link from "next/link";
import { StandalonePage } from "@/components/shell/standalone-page";
import { Button, LatencyRuler } from "@/components/ui";
import { ROUTES } from "@/lib/routes";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <StandalonePage>
      <div>
        <LatencyRuler
          label="A ruler with one mark, at 4.04 seconds"
          durationMs={6000}
          marks={[{ id: "not-found", atMs: 4040, label: "4.04s", tone: "missed" }]}
        />
        <h1 className="mt-8 text-xl font-semibold text-balance">There is no page here</h1>
        <p className="mt-1.5 text-base text-pretty text-ink-2">
          Part of the address may have been lost when the link was sent. Everything else is where it
          was.
        </p>
        <Button asChild variant="primary" className="mt-5">
          <Link href={ROUTES.overview}>Open the overview</Link>
        </Button>
      </div>
    </StandalonePage>
  );
}
