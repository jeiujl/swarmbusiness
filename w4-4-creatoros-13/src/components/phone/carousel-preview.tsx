"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { IconButton } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { reducedMotion } from "@/components/ui/motion";
import { SlotText } from "@/components/ui/slot-text";
import type { CarouselPlan, CarouselSlide, CreatorIdentity, SlideRole } from "@/lib/engine/types";
import { clamp, decapitalize, fillSlots } from "@/lib/engine/text";
import { useWorkspace } from "@/lib/workspace/store";
import { CutText } from "./cut-text";
import { Avatar, PhoneFrame, StatusBar, Unknown } from "./frame";

/**
 * The carousel as a post you can swipe, with the words set in type and a pencil
 * note where each picture goes. Facts typed into [gaps] show up by themselves.
 *
 *   <CarouselPreview plan={plan} creator={workspace.creator} />
 *
 * Give it `slide` and `onSlide` to keep it in step with a list on the page.
 */
export function CarouselPreview({
  plan,
  creator,
  slide,
  onSlide,
}: {
  plan: Pick<CarouselPlan, "title" | "slides" | "caption">;
  creator: CreatorIdentity;
  /** Which slide is showing, from 0. Leave it out and the preview keeps track. */
  slide?: number;
  onSlide?: (slide: number) => void;
}) {
  const { slotValues } = useWorkspace();
  const track = useRef<HTMLDivElement>(null);
  /** The slide a button press is on its way to. The ones it passes don't count. */
  const heading = useRef<number | null>(null);
  const [own, setOwn] = useState(0);
  const count = plan.slides.length;
  const current = clamp(slide ?? own, 0, Math.max(0, count - 1));

  useEffect(() => {
    const element = track.current;
    if (!element || Math.round(element.scrollLeft / element.clientWidth) === current) return;
    heading.current = current;
    element.scrollTo({ left: current * element.clientWidth, behavior: reducedMotion() ? "instant" : "smooth" });
  }, [current]);

  if (count === 0) return null;

  function goTo(next: number) {
    const target = clamp(next, 0, count - 1);
    setOwn(target);
    onSlide?.(target);
  }

  function onKeyDown(event: KeyboardEvent) {
    const steps: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 };
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault();
    goTo(current + step);
  }

  /** The buttons and dots follow a swipe. */
  function onScroll() {
    const element = track.current;
    if (!element) return;
    const position = element.scrollLeft / element.clientWidth;
    if (heading.current !== null) {
      if (Math.abs(position - heading.current) < 0.02) heading.current = null;
      return;
    }
    const next = Math.round(position);
    if (next !== current) goTo(next);
  }

  const fill = (text: string) => fillSlots(text, slotValues);
  const shown = plan.slides[current]!;
  return (
    <PhoneFrame
      label={`Preview of the carousel "${fill(plan.title)}"`}
      reserve="14.5rem"
      beside={
        <div>
          <div className="flex items-center gap-2">
            <IconButton icon="back" label="Previous slide" disabled={current === 0} onClick={() => goTo(current - 1)} />
            <IconButton icon="forward" label="Next slide" disabled={current === count - 1} onClick={() => goTo(current + 1)} />
            <p aria-live="polite" className="ml-1 text-sm text-graphite">
              Slide {current + 1} of {count}
            </p>
          </div>
          {shown.swipeReason && (
            <div className="mt-3.5 border-l-2 border-ink pl-3.5">
              <p className="note">Why they swipe: {decapitalize(fill(shown.swipeReason))}</p>
            </div>
          )}
        </div>
      }
    >
      <StatusBar />
      <div className="flex h-13 shrink-0 items-center gap-2.5 px-3.5">
        <Avatar name={creator.name || creator.handle} />
        <p className="min-w-0 grow truncate font-semibold">{creator.handle || <Unknown className="h-2 w-24" />}</p>
        <Icon name="more" className="size-5" />
      </div>

      <div className="relative shrink-0">
        <div
          ref={track}
          role="group"
          aria-label="Slides"
          tabIndex={0}
          onKeyDown={onKeyDown}
          onScroll={onScroll}
          onPointerDown={() => {
            heading.current = null;
          }}
          className="flex aspect-[4/5] snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden focus-visible:-outline-offset-2"
        >
          {plan.slides.map((item) => (
            <Slide key={item.id} slide={{ ...item, headline: fill(item.headline), body: fill(item.body), visual: fill(item.visual) }} />
          ))}
        </div>
        <span aria-hidden className="absolute top-2.5 right-2.5 rounded-full bg-graphite px-2.5 py-1 text-xs text-sheet tabular-nums">
          {current + 1}/{count}
        </span>
      </div>

      <div aria-hidden className="relative flex shrink-0 items-center gap-3.5 px-3.5 pt-3">
        <Icon name="heart" className="size-6" />
        <Icon name="comment" className="size-6" />
        <Icon name="share" className="size-6" />
        <span className="absolute left-1/2 flex -translate-x-1/2 gap-1">
          {plan.slides.map((item, index) => (
            <span key={item.id} className={`size-1.5 rounded-full ${index === current ? "bg-soot" : "bg-edge/45"}`} />
          ))}
        </span>
        <Icon name="save" className="ml-auto size-6" />
      </div>
      <div className="px-3.5 pt-3">
        <Unknown className="mb-1.5 h-2 w-24" />
        {plan.caption && <CutText lead={creator.handle || undefined} text={fill(plan.caption)} lines={3} />}
      </div>
    </PhoneFrame>
  );
}

const LOOKS: Record<SlideRole, string> = {
  hook: "bg-soot text-sheet",
  value: "bg-sheet border-y border-rule",
  proof: "bg-well",
  recap: "bg-well",
  cta: "bg-soot text-sheet",
};

/** The words take the room they need, and the picture gets what is left. */
function Slide({ slide }: { slide: CarouselSlide }) {
  const isLoud = slide.role === "hook" || slide.role === "cta";
  const size = slide.headline.length < 34 ? "text-3xl" : slide.headline.length < 80 ? "text-2xl" : "text-xl";
  return (
    <section
      aria-label={`Slide ${slide.number}`}
      className={`flex h-full w-full shrink-0 snap-center snap-always flex-col gap-3 overflow-hidden px-6 pt-9 pb-6 ${LOOKS[slide.role]}`}
    >
      <p className={`shrink-0 font-display tracking-tight text-balance [overflow-wrap:anywhere] ${size}`}>
        <SlotText plain text={slide.headline} />
      </p>
      {slide.body && (
        <p className="shrink-0 text-lg whitespace-pre-wrap [overflow-wrap:anywhere]">
          <SlotText plain text={slide.body} />
        </p>
      )}
      {slide.visual && (
        <div
          className={`mt-1 grid min-h-0 grow place-items-center overflow-hidden rounded-sm border border-dashed px-5 py-2 ${isLoud ? "border-wash/60" : "border-ink/60"}`}
        >
          <p className={`text-center font-display text-base italic ${isLoud ? "text-wash" : "text-ink"}`}>{slide.visual}</p>
        </div>
      )}
    </section>
  );
}
