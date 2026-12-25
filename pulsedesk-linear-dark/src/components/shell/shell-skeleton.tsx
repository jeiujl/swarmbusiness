import { Skeleton } from "@/components/ui/page";

/** First paint: the frame of the app, so nothing jumps when the data arrives. */
export function ShellSkeleton() {
  return (
    <div className="flex min-h-dvh" aria-busy="true">
      <p className="sr-only" role="status">
        Loading PulseDesk
      </p>
      <div className="hidden w-56 shrink-0 border-r p-3 md:block">
        <Skeleton className="h-5 w-24" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-12 items-center border-b px-4">
          <Skeleton className="h-8 w-40" />
        </div>
        <div className="mx-auto grid w-full max-w-6xl gap-5 px-4 py-6 md:px-6">
          <Skeleton className="h-7 w-72" />
          <Skeleton className="h-40" />
          <Skeleton className="h-24" />
        </div>
      </div>
    </div>
  );
}
