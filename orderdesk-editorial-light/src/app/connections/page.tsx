import type { Metadata } from "next";
import { referenceFrom } from "@/components/connections/calls";
import { ConnectionsView } from "@/components/connections/connections-view";
import { openApiDocument } from "@/server/api/openapi";
import { NEEDS } from "@/server/env";
import { PROBLEMS } from "@/server/http/problem";
import { statusNow } from "./status-now";

export const metadata: Metadata = { title: "Connections" };

export default async function ConnectionsPage() {
  return (
    <ConnectionsView
      atFirst={await statusNow()}
      needs={NEEDS}
      problems={PROBLEMS}
      calls={referenceFrom(openApiDocument()).calls.length}
    />
  );
}
