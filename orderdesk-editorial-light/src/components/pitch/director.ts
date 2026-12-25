"use client";

import { create } from "zustand";
import {
  clearInput,
  editInputs,
  isFilledIn,
  resetCalculator,
  restoreSnapshot,
  setCompany,
  takeSnapshot,
} from "@/components/roi/roi-state";
import { announce, toast } from "@/components/ui";
import { clearBench } from "@/components/workbench/bench";
import {
  indexOf,
  NOT_STARTED,
  paused,
  resumed,
  started,
  type GapId,
  type Step,
  type Target,
  type TrackId,
} from "@/lib/pitch";
import type { Act, NotesAt, Status } from "@/lib/pitch-board";
import { castFrom, type Cast } from "@/lib/pitch-cast";
import { putBack, remember, setScene } from "@/lib/pitch-stage";
import { stepsFor } from "@/lib/pitch-tracks";
import { useDesk, type DeskState } from "@/lib/store";
import { openPitch, useOwn, usePitch } from "./pitch-state";

/**
 * Runs the show. Every way to move through it ends up here: the buttons in
 * either window, the keyboard, the palette. It changes the desk and the page and
 * says where to look; use-follow.ts does the looking.
 */

/** What changes the page: the app's router, or a stand-in in tests. */
export interface Travel {
  /** Path and query of the page that is open. */
  here: () => string;
  push: (path: string) => void;
  prefetch: (path: string) => void;
}

/** Where a step wants the app to be. A new object for every move, so the same place twice is still news. */
export interface Wanted {
  path: string;
  at: Target | null;
  dim: boolean;
}

interface Stage {
  /** Read from the desk when the show opens. */
  cast: Cast | null;
  /** The catalog and floors it was read with. */
  read: Pick<DeskState, "book" | "floors"> | null;
  wanted: Wanted | null;
  status: Status;
}

const EMPTY: Stage = { cast: null, read: null, wanted: null, status: "there" };
export const useStage = create<Stage>(() => EMPTY);

export const pageOf = (path: string): string => path.split(/[?#]/)[0];

let travel: Travel | null = null;

/** Lends the show the router. Returns how to take it back. */
export function connect(by: Travel): () => void {
  travel = by;
  return () => {
    if (travel === by) travel = null;
  };
}

/** Path and query of the open page, or null while the app is still on its way to the page of the step before. */
function openPage(by: Travel): string | null {
  const here = by.here();
  const { wanted, status } = useStage.getState();
  return status === "moving" && wanted && pageOf(wanted.path) !== pageOf(here) ? null : here;
}

/** The cast, read again when prices or floors changed under it, unless that would write out the step on show. */
function castNow(): Cast {
  const { book, floors } = useDesk.getState();
  const { cast, read } = useStage.getState();
  if (cast && read?.book === book && read.floors === floors) return cast;
  const fresh = castFrom();
  const { phase, track, stepId } = usePitch.getState();
  if (cast && phase === "on" && !stepsFor(track, fresh).some(({ id }) => id === stepId)) return cast;
  useStage.setState({ cast: fresh, read: { book, floors } });
  return fresh;
}

const stepsNow = (): Step[] => stepsFor(usePitch.getState().track, castNow());

/** The show has opened, or the page was reloaded in the middle of one. */
export function enter() {
  if (useStage.getState().cast) return;
  const { phase, stepId, numbers, theirs } = usePitch.getState();
  if (!numbers) {
    // Both before anything is typed on the card: on the calculator's own page that changes the address.
    usePitch.setState({ numbers: takeSnapshot(), home: travel?.here() ?? "/" });
    if (theirs) restoreSnapshot(theirs);
    usePitch.setState({ leftover: isFilledIn() ? takeSnapshot().company : null });
  }
  castNow();
  if (phase === "on") go(stepId ?? "");
}

/** Shows a step from wherever the app is now. */
export function go(id: string) {
  const { track, before } = usePitch.getState();
  const cast = castNow();
  const steps = stepsFor(track, cast);
  const at = indexOf(steps, id);
  const { id: stepId, title, scene } = steps[at];
  usePitch.setState({ stepId });
  announce(`Step ${at + 1} of ${steps.length}. ${title}`);
  if (!scene || !before || !travel) return useStage.setState({ wanted: null, status: "there" });

  const open = openPage(travel);
  const set = setScene(scene, before, { here: pageOf(travel.here()), rep: cast.rep.id });
  usePitch.setState({ before: set.before });
  useStage.setState({
    wanted: { path: set.path, at: scene.at ?? null, dim: scene.dim ?? true },
    status: "moving",
  });
  if (open === null || set.path !== pageOf(open)) travel.push(set.path);
}

function begin(stepId: string, clock = started(Date.now())) {
  const { before, home } = usePitch.getState();
  usePitch.setState({ phase: "on", clock, before: before ?? remember(home) });
  for (const { scene } of stepsNow()) if (scene && !scene.path.includes("{")) travel?.prefetch(scene.path);
  go(stepId);
}

export function next() {
  const { phase, stepId } = usePitch.getState();
  const steps = stepsNow();
  if (phase === "prep") return begin(steps[0].id);
  const to = steps[indexOf(steps, stepId ?? "") + 1];
  if (to) go(to.id);
}

export function back() {
  const { phase, stepId, notes } = usePitch.getState();
  if (phase !== "on") return;
  const steps = stepsNow();
  const at = indexOf(steps, stepId ?? "");
  if (at > 0) return go(steps[at - 1].id);
  // Before the first step comes the card. Nobody has heard anything yet, so the clock starts again.
  if (notes !== "hidden") usePitch.setState({ phase: "prep", clock: NOT_STARTED });
}

export const showNotes = (notes: NotesAt) => usePitch.setState({ notes });

/** Ends the show and puts back the desk, the calculator, the person and the page. */
export function end() {
  const { phase, track, before, numbers, clock, stepId } = usePitch.getState();
  if (phase === "off") return;
  const theirs = takeSnapshot();
  const changed = numbers !== null && JSON.stringify(theirs) !== JSON.stringify(numbers);
  // Not read from the desk again: the way out has to work whatever state that is in.
  const { cast } = useStage.getState();
  const finished = cast !== null && stepId === stepsFor(track, cast).at(-1)?.id;
  // The notes leave the page with the phase, and take the router with them.
  const by = travel;
  const open = by && openPage(by);

  if (before) {
    putBack(before);
    clearBench();
  }
  if (numbers) restoreSnapshot(numbers);
  useStage.setState(EMPTY);
  usePitch.setState({
    phase: "off",
    notes: "open",
    clock: paused(clock, Date.now()),
    before: null,
    numbers: null,
    theirs: changed ? theirs : null,
  });
  if (!before) return;
  if (open !== before.path) by?.push(before.path);

  const whose = theirs.company ? `the numbers for ${theirs.company}` : "the numbers you entered";
  toast({
    title: "Pitch ended",
    body: changed
      ? `The desk is as it was, and ${whose} are out of the calculator.`
      : "The desk and the calculator are as they were.",
    action: changed
      ? { label: "Keep their numbers", run: () => restoreSnapshot(theirs) }
      : finished
        ? undefined
        : { label: "Go on with it", run: () => openPitch() },
  });
}

function fill(id: GapId, value: string | number | null) {
  const words = String(value ?? "");
  switch (id) {
    case "company":
      return setCompany(words);
    case "requests":
      return value === null ? clearInput("requestsPerDay") : editInputs({ requestsPerDay: Number(value) });
    case "price":
      return editInputs({ monthlyPrice: Number(value) || null });
    case "who":
    case "when":
      return usePitch.setState({ [id]: words });
    default:
      return useOwn.setState({ [id]: words });
  }
}

/** For the next prospect. What the presenter said about their own business stays. */
function clear() {
  resetCalculator();
  usePitch.setState({ who: "", when: "", theirs: null, leftover: null, stepId: null });
}

const setTrack = (track: TrackId) => usePitch.setState({ track, stepId: null });

/** Does what the notes ask for. save and window need the page they were asked on. */
export function perform(act: Exclude<Act, { do: "save" | "window" }>) {
  const { clock, stepId } = usePitch.getState();
  switch (act.do) {
    case "next":
      return next();
    case "back":
      return back();
    case "again":
      return go(stepId ?? "");
    case "go":
      return go(act.id);
    case "go-on":
      return begin(stepId ?? "", resumed(clock, Date.now()));
    case "pause":
      return usePitch.setState({ clock: paused(clock, Date.now()) });
    case "resume":
      return usePitch.setState({ clock: resumed(clock, Date.now()) });
    case "track":
      return setTrack(act.track);
    case "fill":
      return fill(act.id, act.value);
    case "clear":
      return clear();
    case "notes":
      return showNotes(act.at);
    case "end":
      return end();
  }
}
