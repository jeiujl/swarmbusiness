import { Panel, PanelHeader } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import type { RankedProspect } from "@/lib/types";

/** The list and the details before the browser has said what day it is. */
export function ListBlanks({ shops }: { shops: readonly RankedProspect[] }) {
  return (
    <Panel>
      <PanelHeader title="Hamilton, Ontario" />
      {shops.map(({ id }) => (
        <div key={id} className="h-[57px] border-b border-steel-100 p-4">
          <Skeleton className="h-4 w-48" />
        </div>
      ))}
    </Panel>
  );
}
