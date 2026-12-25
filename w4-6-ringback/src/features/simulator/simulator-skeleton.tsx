import { Panel } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import { Stage } from "./stage";

/**
 * The page before the browser has worked out what day it is. Everything on this screen depends on
 * that, so the only words are the name of the page, for a screen reader or a search.
 */
export function SimulatorSkeleton() {
  return (
    <Stage
      headline={
        <>
          <span className="sr-only">Missed call simulator</span>
          <Skeleton className="h-[0.8lh] w-11/12 md:w-3/4" />
          <Skeleton className="mt-[0.2lh] h-[0.8lh] w-4/5 md:w-1/2" />
        </>
      }
      sub={<Skeleton className="mt-[0.2lh] h-[0.7lh] w-full max-w-[36rem]" />}
      callRow={<Skeleton className="h-14 rounded-md" />}
      controls={<Skeleton className="h-14.5 rounded-md pointer-coarse:h-17" />}
      track={<Skeleton className="h-36 rounded-md md:h-27" />}
      calls={<Sheet />}
      phone={<Skeleton className="mx-auto h-full w-full max-w-md rounded-phone" />}
      order={<Sheet />}
      board={<Sheet />}
    />
  );
}

/** A clean sheet of paper with the title still to come. */
function Sheet() {
  return (
    <Panel className="min-h-60 flex-1 p-4">
      <Skeleton className="h-5 w-32" />
      <Skeleton className="mt-6 h-4 w-3/4" />
      <Skeleton className="mt-3 h-4 w-1/2" />
    </Panel>
  );
}
