import type { ReactNode, Ref } from "react";
import { cn } from "@/lib/cn";

export interface StageProps {
  headline: ReactNode;
  /** The pitch, then a running commentary, then the money. */
  sub: ReactNode;
  /** One row that names the call. Hidden where the list has a column of its own. */
  callRow: ReactNode;
  controls: ReactNode;
  /** A call is loaded, so on a phone the controls stay in reach while the page scrolls. */
  keepControls?: boolean;
  track: ReactNode;
  calls: ReactNode;
  phone: ReactNode;
  order: ReactNode;
  board: ReactNode;
  controlsRef?: Ref<HTMLDivElement>;
  trackRef?: Ref<HTMLDivElement>;
  phoneRef?: Ref<HTMLDivElement>;
}

/**
 * Where everything goes, and nothing else. The loading screen uses it too, so the real one arrives
 * exactly on top.
 *
 * From 1024px the page is one screen tall and the columns share whatever height is left over, each
 * scrolling inside itself. A short window gives up the margins and the big headline first. Below that
 * width it is a page that scrolls, in the order the story is told.
 */
export function Stage({
  headline,
  sub,
  callRow,
  controls,
  keepControls = false,
  track,
  calls,
  phone,
  order,
  board,
  controlsRef,
  trackRef,
  phoneRef,
}: StageProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3.5",
        "lg:h-[clamp(36rem,calc(100dvh-7rem),64rem)]",
        "[@media(max-height:51rem)]:lg:-mt-3 [@media(max-height:51rem)]:lg:-mb-4 [@media(max-height:51rem)]:lg:h-[clamp(34rem,calc(100dvh-5.25rem),64rem)] [@media(max-height:51rem)]:lg:gap-3",
      )}
    >
      <header className="max-lg:contents lg:grid lg:shrink-0 lg:grid-cols-[minmax(0,1fr)_27rem] lg:items-end lg:gap-x-8 lg:gap-y-2">
        <h1 className="grid min-h-[3lh] content-end text-3xl md:min-h-[2lh] xl:[@media(min-height:51rem)]:text-4xl">
          {headline}
        </h1>
        <p className="line-clamp-3 min-h-[3lh] text-md text-muted max-lg:-mt-1.5 md:line-clamp-2 md:min-h-[2lh] lg:order-last lg:col-span-2 lg:line-clamp-1 lg:min-h-[1lh]">
          {sub}
        </p>
        <div className="max-md:contents md:max-lg:grid md:max-lg:grid-cols-[minmax(0,1fr)_22rem] md:max-lg:items-center md:max-lg:gap-3.5 lg:flex lg:flex-col lg:gap-2">
          <div className="xl:hidden">{callRow}</div>
          <div
            ref={controlsRef}
            className={cn(
              "max-md:-mx-3.5 max-md:-my-2 max-md:px-3.5 max-md:py-2",
              keepControls &&
                "max-md:sticky max-md:top-(--console-h) max-md:z-20 max-md:bg-navy-950",
            )}
          >
            {controls}
          </div>
        </div>
      </header>

      <div ref={trackRef} className="shrink-0">
        {track}
      </div>

      <div className="grid gap-3.5 md:max-lg:grid-cols-2 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(18rem,1fr)_minmax(18rem,1.04fr)_minmax(15.5rem,18.125rem)] lg:grid-rows-[minmax(0,1fr)] xl:grid-cols-[minmax(13rem,15.625rem)_minmax(19rem,1fr)_minmax(19rem,1.04fr)_minmax(15.5rem,18.125rem)]">
        <div className="hidden min-h-0 min-w-0 xl:flex xl:flex-col">{calls}</div>
        <div
          ref={phoneRef}
          className="flex min-h-0 min-w-0 max-md:h-[clamp(22rem,calc(100dvh-22.5rem),34rem)] md:max-lg:h-[clamp(26rem,calc(100dvh-31rem),36rem)]"
        >
          {phone}
        </div>
        <div className="flex min-h-0 min-w-0 flex-col md:max-lg:h-[clamp(26rem,calc(100dvh-31rem),36rem)]">
          {order}
        </div>
        <div className="flex min-h-0 min-w-0 flex-col gap-3.5 md:max-lg:col-span-2">{board}</div>
      </div>
    </div>
  );
}
