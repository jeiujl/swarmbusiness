import type { Metadata } from "next";
import { ApiView } from "@/components/connections/api-view";
import { referenceFrom } from "@/components/connections/calls";
import { SPECIMEN } from "@/components/connections/snippets";
import { openApiDocument } from "@/server/api/openapi";
import { PROBLEMS } from "@/server/http/problem";
import { signature } from "@/server/outbound/erp";
import { statusNow } from "../status-now";

export const metadata: Metadata = { title: "API" };

/** What the page says about the API comes from the API itself. */
export default async function ApiPage() {
  const { secret, timestamp, body } = SPECIMEN;
  return (
    <ApiView
      atFirst={await statusNow()}
      reference={referenceFrom(openApiDocument())}
      problems={PROBLEMS}
      expected={signature(secret, timestamp, body).split("v1=")[1]}
    />
  );
}
