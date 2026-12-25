"use client";

import { ErrorNote } from "@/components/shell/error-note";
import { Page } from "@/components/ui";

/** A page broke. The shell around it still works. */
export default function PageError(props: { error: unknown; retry: () => void }) {
  return (
    <Page className="pt-[14vh] md:pt-[14vh]">
      <ErrorNote {...props} />
    </Page>
  );
}
