import type { Metadata } from "next";
import { History, SquareKanban } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="max-w-2xl md:py-8">
      <PageHeader
        title="That address rang out."
        description="There is no page here. The link may be old or missing a letter. The simulator and the dispatch board are both still open."
      />
      <div className="flex flex-wrap gap-2.5">
        <ButtonLink href="/" variant="primary" icon={History}>
          Open the simulator
        </ButtonLink>
        <ButtonLink href="/board" icon={SquareKanban}>
          Open the board
        </ButtonLink>
      </div>
    </div>
  );
}
