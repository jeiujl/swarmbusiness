import type { Metadata } from "next";
import { connection } from "next/server";
import { referenceFrom } from "@/components/connections/calls";
import { ConnectionsView } from "@/components/connections/connections-view";
import { SPECIMEN } from "@/components/connections/snippets";
import { openApiDocument } from "@/server/api/openapi";
import type { ServerStatus } from "@/server/api/schemas";
import { env, EnvironmentError, NEEDS } from "@/server/env";
import { PROBLEMS } from "@/server/http/problem";
import { signature } from "@/server/outbound/erp";
import { openStatus } from "@/server/services/status";

export const metadata: Metadata = { title: "Connections" };

/** Sent along with the page, so that it says how things stand from the first moment. */
async function statusNow(): Promise<ServerStatus | null> {
  await connection();
  try {
    return openStatus({ sandbox: !env().DATABASE_URL, now: new Date() });
  } catch (error) {
    // Settings that make no sense. The page asks for itself, and shows what the server answers.
    if (error instanceof EnvironmentError) return null;
    throw error;
  }
}

/** What the page says about the API comes from the API itself. */
export default async function ConnectionsPage() {
  const { secret, timestamp, body } = SPECIMEN;
  return (
    <ConnectionsView
      atFirst={await statusNow()}
      reference={referenceFrom(openApiDocument())}
      needs={NEEDS}
      problems={PROBLEMS}
      expected={signature(secret, timestamp, body).split("v1=")[1]}
    />
  );
}
