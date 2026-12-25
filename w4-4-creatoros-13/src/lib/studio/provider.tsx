"use client";

import {
  createContext,
  use,
  useContext,
  useDeferredValue,
  useEffect,
  useMemo,
  type ReactNode,
} from "react";
import { rulesEngine } from "@/lib/engine";
import { isPromise, type SkillEngine } from "@/lib/engine/adapter";
import type { SkillId, SkillOutput } from "@/lib/engine/types";
import { flush, hydrate, useWorkspace } from "@/lib/workspace/store";
import { createRun, type StudioRun } from "./pipeline";

interface StudioContextValue {
  run: StudioRun;
  engineName: string;
  /** True while the drafts are catching up with the latest typing. */
  catchingUp: boolean;
}

const StudioContext = createContext<StudioContextValue | null>(null);

/**
 * Loads saved work, then keeps one set of skill results for the active creator.
 * Pass a different `engine` to swap in an LLM adapter for the whole studio.
 */
export function StudioProvider({
  children,
  engine = rulesEngine,
}: {
  children: ReactNode;
  engine?: SkillEngine;
}) {
  useEffect(() => {
    hydrate();
    // Tests and scripts wait for this before typing.
    document.documentElement.dataset.studio = "ready";
    const onHide = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
    };
  }, []);

  // Typing stays smooth: the field updates now, the drafts a moment later.
  const workspace = useWorkspace();
  const settled = useDeferredValue(workspace);
  const run = useMemo(() => createRun(settled, engine), [settled, engine]);
  const value = useMemo(
    () => ({ run, engineName: engine.name, catchingUp: settled !== workspace }),
    [run, engine, settled, workspace],
  );
  return <StudioContext value={value}>{children}</StudioContext>;
}

export function useStudio(): StudioContextValue {
  const studio = useContext(StudioContext);
  if (!studio) throw new Error("useStudio() needs a <StudioProvider> above it");
  return studio;
}

/**
 * The result of one skill for the active creator.
 *
 *   const report = useSkill("hook-scorer");
 *
 * With the rules engine the answer is there on the first render. With an async
 * engine the component suspends, so keep a <Suspense> boundary above it; later
 * updates keep the old result on screen until the new one is ready.
 */
export function useSkill<K extends SkillId>(skill: K): SkillOutput<K> {
  const result = useStudio().run.get(skill);
  return isPromise(result) ? use(result) : result;
}
