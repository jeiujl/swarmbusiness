/**
 * Keeps what people did in this browser, and the sample data under it fresh.
 *
 * One change is written at once; a burst of them, like dragging a slider, when it is
 * over. Several tabs can be open: each writes only the industries it changed, and takes
 * over what another tab wrote. Where nothing can be saved the app runs on in memory and
 * says so once.
 */

import type { StoreApi } from "zustand";
import { daysApart } from "@/lib/data/calendar";
import { changesIn, isSame } from "@/lib/store/changes";
import { type Saved, bringUpToDate, readSaved, writeSaved } from "@/lib/store/formats";
import { plant } from "@/lib/store/sample";
import { useUi } from "@/lib/store/ui";
import { type Prospect, VERTICAL_IDS, type VerticalId, type Workspace } from "@/lib/types";

export const STORAGE_KEY = "pulsedesk";

/** Changes closer together than this belong to one movement. */
const BURST_MS = 40;
const BURST_IS_OVER_MS = 200;
/** After this long "4 minutes ago" is no longer true of anybody in the sample. */
const STALE_MS = 60 * 60_000;

export interface Kept {
  verticalId: VerticalId;
  prospect: Prospect;
  workspaces: Record<VerticalId, Workspace>;
}

type Workspaces = Kept["workspaces"];

function eachIndustry(make: (id: VerticalId) => Workspace): Workspaces {
  return Object.fromEntries(VERTICAL_IDS.map((id) => [id, make(id)])) as Workspaces;
}

export function plantAll(now: number): Workspaces {
  return eachIndustry((id) => plant(id, now));
}

function restore(saved: Saved, id: VerticalId, now: number): Workspace {
  const changes = saved.workspaces[id];
  return (changes && bringUpToDate(id, changes, now)) ?? plant(id, now);
}

let hasTold = false;

/** Toasts bring React along, so they stay out until there is something to say. */
function tellOnce(): void {
  if (hasTold) return;
  hasTold = true;
  void import("@/components/ui/toast").then(({ toast }) =>
    toast({
      title: "This browser is not saving changes",
      description: "The demo works as usual. After a reload it starts again from the sample data.",
      durationMs: 12_000,
    }),
  );
}

/** What was kept from last time, and `keep` to go on keeping it once there is a store. */
export function openStorage(now: number): {
  state: Kept;
  keep: (store: Pick<StoreApi<Kept>, "getState" | "setState" | "subscribe">) => void;
} {
  if (typeof window === "undefined") {
    return { state: { ...readSaved(null), workspaces: plantAll(now) }, keep: () => {} };
  }

  let saved = readSaved(null);
  try {
    saved = readSaved(localStorage.getItem(STORAGE_KEY));
  } catch {
    tellOnce();
  }
  const state: Kept = { ...saved, workspaces: eachIndustry((id) => restore(saved, id, now)) };

  return {
    state,
    keep(store) {
      /** The state in memory when it last matched a save, and that save. */
      let synced = state;
      let held = saved.workspaces;
      let freshAt = now;
      let changedAt = -Infinity;
      let isDirty = false;
      let timer: ReturnType<typeof setTimeout> | undefined;

      const write = () => {
        clearTimeout(timer);
        if (!isDirty) return;
        const { verticalId, prospect, workspaces } = store.getState();
        try {
          /* Another tab may have written since. Only what changed here goes on top. */
          const next = readSaved(localStorage.getItem(STORAGE_KEY));
          const ours = { ...held };
          if (verticalId !== synced.verticalId) next.verticalId = verticalId;
          if (prospect !== synced.prospect) next.prospect = prospect;
          for (const id of VERTICAL_IDS) {
            if (workspaces[id] === synced.workspaces[id]) continue;
            const changes = changesIn(id, workspaces[id], changedAt) ?? undefined;
            next.workspaces[id] = changes;
            ours[id] = changes;
          }
          localStorage.setItem(STORAGE_KEY, writeSaved(next));
          isDirty = false;
          synced = { verticalId, prospect, workspaces };
          held = ours;
        } catch {
          tellOnce();
        }
      };

      const take = (next: Partial<Kept>) => {
        synced = { ...synced, ...next };
        store.setState(next);
      };

      const adopt = () => {
        write();
        const theirs = readSaved(localStorage.getItem(STORAGE_KEY));
        const { prospect, workspaces } = store.getState();
        take({
          prospect: isSame(theirs.prospect, prospect) ? prospect : theirs.prospect,
          workspaces: eachIndustry((id) =>
            isSame(theirs.workspaces[id], held[id])
              ? workspaces[id]
              : restore(theirs, id, Date.now()),
          ),
        });
        held = theirs.workspaces;
      };

      const refresh = () => {
        const at = Date.now();
        const isStale = at - freshAt > STALE_MS || daysApart(at, freshAt) !== 0;
        if (document.visibilityState !== "visible" || !isStale || useUi.getState().presenting) {
          return;
        }
        write();
        const { workspaces } = store.getState();
        const asOf = Math.max(freshAt, changedAt);
        freshAt = at;
        take({
          workspaces: eachIndustry((id) => {
            const changes = changesIn(id, workspaces[id], asOf);
            return (changes && bringUpToDate(id, changes, at)) ?? plant(id, at);
          }),
        });
      };

      store.subscribe((next) => {
        const isOurs = (["verticalId", "prospect", "workspaces"] as const).some(
          (key) => next[key] !== synced[key],
        );
        if (!isOurs) return;
        const at = Date.now();
        const isBurst = Math.abs(at - changedAt) < BURST_MS;
        changedAt = at;
        isDirty = true;
        clearTimeout(timer);
        if (isBurst) timer = setTimeout(write, BURST_IS_OVER_MS);
        else queueMicrotask(write);
      });

      window.addEventListener("storage", ({ key }) => {
        if (key === STORAGE_KEY || key === null) adopt();
      });
      window.addEventListener("pagehide", write);
      window.addEventListener("focus", refresh);
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") write();
        else refresh();
      });
    },
  };
}
