"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo } from "react";
import { BrowserKey } from "@/components/connections/browser-key";
import { CheckAgain, checkAgain, Trouble, useServerStatus } from "@/components/connections/check-again";
import { ConnectionList } from "@/components/connections/connection-list";
import { showCall } from "@/components/connections/console-state";
import { Section } from "@/components/connections/section";
import type { Place } from "@/components/connections/setups";
import type { Needs } from "@/components/connections/standing";
import { Page } from "@/components/ui";
import { useServerLink } from "@/lib/api-client";
import { useCommands } from "@/lib/commands";
import { useHydrated } from "@/lib/hooks";
import type { ServerStatus } from "@/server/api/schemas";
import type { PROBLEMS } from "@/server/http/problem";

/** Where this server answers, which only the browser knows. */
function usePlace(): Place {
  const hydrated = useHydrated();
  const access = useServerLink((link) => (link.status?.mode === "live" ? link.status.access : null));
  return {
    origin: hydrated ? window.location.origin : "",
    organizationId: access?.organization.id ?? null,
    inboundAddresses: access?.inboundAddresses ?? [],
  };
}

/** What ties OrderDesk to the systems a house already runs, for the person who decides about it. */
export function ConnectionsView({
  atFirst,
  needs,
  problems,
  calls,
}: {
  /** What the server told everyone when it sent the page. */
  atFirst: ServerStatus | null;
  needs: Needs;
  problems: typeof PROBLEMS;
  /** How many calls the API has. */
  calls: number;
}) {
  const router = useRouter();
  const { status, found, sandbox, checking } = useServerStatus(atFirst);
  const place = usePlace();

  // An error of the API names its explanation by an address on this page.
  useEffect(() => {
    if (window.location.hash) router.replace(`/connections/api${window.location.hash}`);
  }, [router]);

  const onProof = useCallback(
    (callId: string) => {
      showCall(callId);
      router.push("/connections/api#try");
    },
    [router],
  );

  useCommands(
    useMemo(
      () => [
        { id: "connections.check", label: "Check the connections again", group: "Connections", icon: RefreshCw, run: () => void checkAgain() },
      ],
      [],
    ),
  );

  return (
    <Page
      title="Connections"
      description="OrderDesk works on its own in this browser. These tie it to the systems you already have."
    >
      <Trouble problems={problems} />
      <h2 className="sr-only">What works now, and what each connection adds</h2>
      <ConnectionList
        // Without a key a live server says nothing, and whether there is a key only the browser knows.
        status={sandbox ? status : found}
        {...{ checking, needs, place, calls, onProof }}
      />
      <div className="mt-4 flex justify-end">
        <CheckAgain size="sm" />
      </div>
      {status?.mode === "live" ? (
        <Section
          id="key"
          title="This browser's key"
          lead="With a key, these screens can use what the server offers. It stays in this browser and goes to this server only."
        >
          <BrowserKey />
        </Section>
      ) : null}
    </Page>
  );
}
