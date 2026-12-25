"use client";

import Link from "next/link";
import { Page } from "@/components/ui";
import { RFQS } from "@/data/rfqs";

/** STARTER. Replaced by the workbench agent with paste, drop and the five samples. */
export function Intake() {
  return (
    <Page title="Workbench">
      <ul className="flex flex-col gap-2">
        {RFQS.filter((r) => r.sample).map((r) => (
          <li key={r.id}>
            <Link className="text-carbon underline" href={`/rfq/${r.id}`}>
              {r.sample?.title}
            </Link>
          </li>
        ))}
      </ul>
    </Page>
  );
}
