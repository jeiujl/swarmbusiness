import type { Metadata } from "next";
import { Lost } from "@/components/studio/lost";
import { StudioShell } from "@/components/studio/shell";

export const metadata: Metadata = { title: "Page not found" };

/** Outside the studio group, so it brings the shell, and the draft-only badge, with it. */
export default function NotFound() {
  return (
    <StudioShell>
      <Lost />
    </StudioShell>
  );
}
