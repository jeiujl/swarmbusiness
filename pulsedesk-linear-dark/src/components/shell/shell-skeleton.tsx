import { Page, Skeleton } from "@/components/ui/page";
import { Sidebar } from "./sidebar";
import { TabBar } from "./tab-bar";
import { TopBarFrame } from "./top-bar";

/** First paint: the real frame, with bars where the data goes, so nothing jumps. */
export function ShellSkeleton() {
  return (
    <div className="flex min-h-dvh" aria-busy="true">
      <p className="sr-only" role="status">
        Loading PulseDesk
      </p>
      <Sidebar
        foot={
          <>
            <Skeleton className="ml-2 h-4 w-24" />
            <Skeleton className="mr-2 ml-auto size-4" />
          </>
        }
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBarFrame>
          <Skeleton className="h-8 w-28 md:w-42 pointer-coarse:h-10" />
          <Skeleton className="ml-2 h-4 w-24 md:w-36" />
          <Skeleton className="ml-auto h-8 w-18 md:w-52 pointer-coarse:h-10" />
        </TopBarFrame>
        <Page>
          <Skeleton className="h-7 w-72 max-w-full" />
          <Skeleton className="h-48" />
          <Skeleton className="h-28" />
        </Page>
      </div>
      <TabBar />
    </div>
  );
}
