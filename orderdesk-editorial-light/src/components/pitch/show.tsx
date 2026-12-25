"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useRoi, type Roi } from "@/components/roi/roi-state";
import { save } from "@/components/roi/take-away";
import type { Act, Board } from "@/lib/pitch-board";
import { Caption } from "./caption";
import { connect, enter, perform } from "./director";
import { FRAME } from "./frame";
import { Notes } from "./notes";
import { usePitch } from "./pitch-state";
import { canOpenSecond, openSecond, useSecondWindow } from "./second-window";
import { ShowKeys } from "./show-keys";
import { Spotlight } from "./spotlight";
import { useBoard } from "./use-board";
import { useFollow } from "./use-follow";

/** The show while it is on. Loaded when somebody starts one. */
export function Show() {
  const router = useRouter();
  const roi = useRoi();
  const board = useBoard(roi);

  useEffect(
    () =>
      connect({
        here: () => window.location.pathname + window.location.search,
        push: (path) => router.push(path),
        prefetch: (path) => router.prefetch(path),
      }),
    [router],
  );
  useEffect(enter, []);
  useFollow();

  if (board) return <Presenting board={board} roi={roi} />;
  return <Frame />;
}

/** Holds the place of the notes for the moment before they are there. */
export function Frame() {
  return usePitch((s) => s.notes) === "open" ? <div className={FRAME} /> : null;
}

function Presenting({ board, roi }: { board: Board; roi: Roi }) {
  const region = useRef<HTMLElement>(null);
  const page = usePathname();
  const { phase, notes, at, steps } = board;
  const open = notes === "open";

  const act = (wish: Act) => {
    if (wish.do === "save") return void save("pdf", roi);
    if (wish.do === "window") return openSecond();
    perform(wish);
  };
  useSecondWindow(board, act);

  // The arrow keys work at once, and the page gets the focus back at the end.
  useEffect(() => region.current?.focus({ preventScroll: true }), [open]);
  useEffect(() => () => document.getElementById("main")?.focus({ preventScroll: true }), []);
  // The button that was pressed may be gone with the step.
  useEffect(() => {
    if (document.activeElement === document.body) region.current?.focus({ preventScroll: true });
  }, [phase, at]);

  return (
    <>
      <ShowKeys key={page} phase={phase} at={at} steps={steps} notes={notes} />
      <Spotlight />
      {open ? (
        <Notes ref={region} board={board} act={act} place="beside" canOpenSecond={canOpenSecond()} />
      ) : phase === "on" ? (
        <Caption ref={region} board={board} act={act} />
      ) : null}
    </>
  );
}
