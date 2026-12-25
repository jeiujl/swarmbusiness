"use client";

import { useEffect, useEffectEvent, useMemo, useState, type KeyboardEvent } from "react";
import { Button, IconButton, SwapLabel } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { useReducedMotion } from "@/components/ui/motion";
import { SlotText } from "@/components/ui/slot-text";
import type { CreatorIdentity, ReelBeat, ReelScript } from "@/lib/engine/types";
import { clamp, clock, decapitalize, fillSlots } from "@/lib/engine/text";
import { useWorkspace } from "@/lib/workspace/store";
import { captionsFor, indexAt } from "./captions";
import { CutText } from "./cut-text";
import { Avatar, PhoneFrame, StatusBar, Unknown } from "./frame";
import { SKETCHES, shotFor } from "./sketches";

/**
 * The reel as a storyboard that plays in real time: the words for the screen,
 * the spoken line as captions, and a pencil sketch of what to film. Facts typed
 * into [gaps] show up by themselves.
 *
 *   <ReelPreview script={script} creator={workspace.creator} />
 *
 * With reduced motion on, it is a still that changes only when asked. Give it
 * `beat` and `onBeat` to keep it in step with the script on the page.
 */
export function ReelPreview({
  script,
  creator,
  beat,
  onBeat,
}: {
  script: Pick<ReelScript, "id" | "title" | "beats" | "caption">;
  creator: CreatorIdentity;
  /** Which beat to show, from 0. A new number jumps to where that beat starts. */
  beat?: number;
  /** Told each time another beat begins, playing or not. */
  onBeat?: (beat: number) => void;
}) {
  const { slotValues } = useWorkspace();
  const beats = useMemo(
    () =>
      script.beats.map((item) => ({
        ...item,
        spoken: fillSlots(item.spoken, slotValues),
        onScreen: fillSlots(item.onScreen, slotValues),
        shot: fillSlots(item.shot, slotValues),
      })),
    [script.beats, slotValues],
  );
  if (beats.length === 0) return null;
  return (
    <Player
      key={script.id}
      title={fillSlots(script.title, slotValues)}
      caption={fillSlots(script.caption, slotValues)}
      beats={beats}
      creator={creator}
      wanted={beat}
      onBeat={onBeat}
    />
  );
}

interface PlayerProps {
  title: string;
  caption: string;
  beats: readonly ReelBeat[];
  creator: CreatorIdentity;
  wanted?: number;
  onBeat?: (beat: number) => void;
}

function Player({ title, caption, beats, creator, wanted, onBeat }: PlayerProps) {
  const total = beats.at(-1)!.end;
  const isStill = useReducedMotion();
  const [time, setTime] = useState(0);
  const [wantsPlay, setWantsPlay] = useState(false);
  const [showSafeArea, setShowSafeArea] = useState(false);

  const hasEnded = time >= total;
  const isPlaying = wantsPlay && !hasEnded && !isStill;
  const index = indexAt(beats, time);
  const beat = beats[index]!;

  // The page asked for another beat. Jumping there while rendering saves a flash of the old one.
  const [answered, setAnswered] = useState(wanted);
  if (wanted !== undefined && wanted !== answered) {
    setAnswered(wanted);
    if (wanted !== index && beats[wanted]) setTime(beats[wanted].start);
  }

  const tell = useEffectEvent((next: number) => onBeat?.(next));
  useEffect(() => {
    tell(index);
  }, [index]);

  useEffect(() => {
    if (!isPlaying) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      // A tab that was in the background doesn't jump ahead when it comes back.
      const passed = Math.min(now - last, 250) / 1000;
      last = now;
      setTime((current) => Math.min(current + passed, total));
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [isPlaying, total]);

  function playOrPause() {
    if (hasEnded) setTime(0);
    setWantsPlay(!isPlaying);
  }

  function goToBeat(next: number) {
    setTime(beats[clamp(next, 0, beats.length - 1)]!.start);
  }

  return (
    <PhoneFrame
      label={`Preview of the reel "${title}"`}
      reserve="18rem"
      beside={
        <div>
          <Timeline beats={beats} time={time} total={total} onChange={setTime} />
          <div className="mt-1 flex items-baseline justify-between gap-4">
            <p aria-live={isPlaying ? "off" : "polite"} className="font-medium">
              {beat.label}
            </p>
            <p className="figures text-sm text-graphite">
              {clock(Math.floor(time))} of {clock(total)}
            </p>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {!isStill && (
              <Button size="sm" look="primary" onClick={playOrPause} className="px-2 text-left">
                <Icon name={isPlaying ? "pause" : "play"} className="size-4.5" />
                <SwapLabel label="Play" other="Pause" swapped={isPlaying} />
              </Button>
            )}
            <IconButton icon="previous" label="Previous beat" disabled={index === 0} onClick={() => goToBeat(index - 1)} />
            <IconButton
              icon="next"
              label="Next beat"
              disabled={index === beats.length - 1}
              onClick={() => goToBeat(index + 1)}
            />
            <Button size="sm" pressed={showSafeArea} onClick={() => setShowSafeArea(!showSafeArea)} className="ml-auto">
              Safe area
            </Button>
          </div>
          <div className="mt-4 border-l-2 border-ink pl-3.5">
            <p className="note">
              {showSafeArea
                ? "Keep words out of the shaded parts. The app puts its buttons and your caption there."
                : `Film this: ${decapitalize(beat.shot) || "whatever fits these words"}.`}
            </p>
          </div>
        </div>
      }
    >
      <Screen
        beat={beat}
        index={index}
        time={time}
        total={total}
        caption={caption}
        creator={creator}
        isStill={isStill}
        showSafeArea={showSafeArea}
      />
      <TabBar name={creator.name || creator.handle} />
    </PhoneFrame>
  );
}

/** The 9:16 picture itself. Words stay clear of the top 14%, the bottom 24% and the right-hand 14%. */
function Screen({
  beat,
  index,
  time,
  total,
  caption,
  creator,
  isStill,
  showSafeArea,
}: {
  beat: ReelBeat;
  index: number;
  time: number;
  total: number;
  caption: string;
  creator: CreatorIdentity;
  isStill: boolean;
  showSafeArea: boolean;
}) {
  const captions = useMemo(() => captionsFor(beat), [beat]);
  const spoken = isStill ? beat.spoken : captions[indexAt(captions, time)]?.text;
  return (
    <div className="relative aspect-[9/16] shrink-0 overflow-hidden bg-well">
      <Sketch description={beat.shot} isCloser={index % 2 === 1} />
      {showSafeArea && <Covered />}
      <StatusBar className="absolute inset-x-0 top-0" />
      <Icon name="back" className="absolute top-11 left-3 size-6" />

      <div className="absolute inset-x-[4.5%] top-[16.5%] mr-[11%]">
        {beat.onScreen && (
          <p className="text-2xl font-semibold tracking-tight text-balance">
            <span className="rounded-md bg-sheet box-decoration-clone px-2 py-0.5 leading-[1.34]">
              <SlotText plain text={beat.onScreen} />
            </span>
          </p>
        )}
      </div>
      <div className="absolute inset-x-[4.5%] bottom-[26.5%] mr-[11%]">
        {spoken && (
          <p className={`font-medium ${isStill ? "text-sm" : "text-base"}`}>
            <span className="rounded-sm bg-soot box-decoration-clone px-1.5 py-0.5 leading-[1.6] text-sheet">
              <SlotText plain text={spoken} />
            </span>
          </p>
        )}
      </div>

      <div aria-hidden className="absolute right-2.5 bottom-6 grid justify-items-center gap-2">
        {(["heart", "comment", "share"] as const).map((icon) => (
          <span key={icon} className="grid justify-items-center gap-1.5">
            <Icon name={icon} className="size-7" />
            <Unknown className="h-1.5 w-5" />
          </span>
        ))}
        <Icon name="more" className="size-6" />
      </div>
      <div className="absolute bottom-6 left-3.5 w-[74%]">
        <p className="flex items-center gap-2 font-semibold">
          <Avatar name={creator.name || creator.handle} className="size-8 text-base" />
          <span className="truncate">{creator.handle || <Unknown className="h-2 w-24" />}</span>
        </p>
        {caption && <CutText text={caption.replace(/\s*\n\s*/g, " ")} lines={1} className="mt-2" />}
      </div>
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] bg-edge/50">
        <span className="block h-full bg-soot" style={{ width: `${(time / total) * 100}%` }} />
      </span>
    </div>
  );
}

/** Pencil on paper, because there is no footage yet. A face moves in a little on every other beat, like a cut would. */
function Sketch({ description, isCloser }: { description: string; isCloser: boolean }) {
  const shot = shotFor(description);
  const sketch = SKETCHES[shot];
  const isPunchedIn = isCloser && shot === "face";
  return (
    <svg
      aria-hidden
      viewBox="0 0 300 300"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`absolute top-[31%] left-1/2 w-[92%] -translate-x-[54%] overflow-visible stroke-ink ${isPunchedIn ? "origin-top scale-[1.22]" : ""}`}
    >
      <path d={sketch.faint} strokeWidth={1.2} opacity={0.4} />
      <path d={sketch.line} strokeWidth={1.7} opacity={0.62} />
    </svg>
  );
}

/** Pencil shading over what the app covers. */
function Covered() {
  return (
    <span aria-hidden>
      <span className="pencil-shade absolute inset-x-0 top-0 h-[14%] border-b border-dashed border-ink" />
      <span className="pencil-shade absolute top-[14%] right-0 h-[62%] w-[14%] border-l border-dashed border-ink" />
      <span className="pencil-shade absolute inset-x-0 bottom-0 h-[24%] border-t border-dashed border-ink" />
    </span>
  );
}

function TabBar({ name }: { name: string }) {
  return (
    <div aria-hidden className="flex grow items-start justify-between px-7 pt-4">
      {(["grid", "search", "plus", "reel"] as const).map((icon) => (
        <Icon key={icon} name={icon} className="size-6" />
      ))}
      <Avatar name={name} className="size-6 text-xs" />
    </div>
  );
}

/** The reel's length on a printer's rule: a short tick for every second, a long one where a beat starts. */
function Timeline({
  beats,
  time,
  total,
  onChange,
}: {
  beats: readonly ReelBeat[];
  time: number;
  total: number;
  onChange: (time: number) => void;
}) {
  const scale = useMemo(() => {
    const x = (second: number) => ((second / total) * 100).toFixed(2);
    const seconds = Array.from({ length: Math.floor(total) }, (_, second) => `M${x(second)} 0V4`);
    const starts = beats.map((beat) => `M${x(beat.start)} 0V14`);
    return ["M0 .5H100", ...seconds, ...starts, "M100 0V14"].join("");
  }, [beats, total]);

  function onKeyDown(event: KeyboardEvent) {
    const steps: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault();
    onChange(clamp(Math.round(time) + step, 0, total));
  }

  return (
    <div className="relative h-11">
      <svg
        aria-hidden
        viewBox="0 0 100 14"
        preserveAspectRatio="none"
        shapeRendering="crispEdges"
        className="absolute inset-x-0 top-4 h-3.5 w-full overflow-visible text-edge"
      >
        <path d={scale} fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke" />
      </svg>
      <input
        type="range"
        min={0}
        max={total}
        step={0.1}
        value={time}
        onChange={(event) => onChange(Number(event.target.value))}
        onKeyDown={onKeyDown}
        aria-label="Place in the reel"
        aria-valuetext={`${Math.floor(time)} seconds, ${beats[indexAt(beats, time)]!.label}`}
        className="tick-range absolute inset-0"
      />
    </div>
  );
}
