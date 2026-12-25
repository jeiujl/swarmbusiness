"use client";

import { ErrorNote } from "@/components/shell/error-note";
import { StandalonePage } from "@/components/shell/standalone-page";

/** The shell itself broke, so there is nothing around this but the logo. */
export default function AppError(props: { error: unknown; retry: () => void }) {
  return (
    <StandalonePage>
      <ErrorNote {...props} />
    </StandalonePage>
  );
}
