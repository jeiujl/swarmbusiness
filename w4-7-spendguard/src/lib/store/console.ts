import { create } from "zustand";
import { persist } from "zustand/middleware";
import { arrivalTime, toRequest } from "@/lib/data/arrivals";
import type { IncomingEntry } from "@/lib/data/entry";
import { INCOMING, INCOMING_BY_KEY } from "@/lib/data/incoming";
import { SCENARIO_BY_KEY } from "@/lib/data/scenarios";
import { getSeed } from "@/lib/data/seed";
import { addMs, MINUTE } from "@/lib/time";
import { applyCommand, CommandError, nextRequestId, type Command } from "@/lib/workspace/commands";
import {
  feedState, openingSession, persistVersion, restoreSession, sessionStorage, STORAGE_KEY, toStoredSession,
} from "./session";
import type { ActionResult, ConsoleState, RequestResult } from "./types";

/** A scenario picked from the menu arrives this many minutes after the last event. */
const SCENARIO_GAP_MINUTES = 2;

export const useConsole = create<ConsoleState>()(
  persist(
    (set, get) => {
      /** Applies one change and remembers it, or explains why it could not be made. */
      const run = (command: Command): ActionResult => {
        try {
          const data = applyCommand(get().data, command);
          set((state) => ({ data, commands: [...state.commands, command] }));
          return { ok: true };
        } catch (error) {
          if (error instanceof CommandError) return { ok: false, message: error.message };
          throw error;
        }
      };

      /** Who is acting, and when: a person's change moves the demo clock on by a minute. */
      const signed = () => ({ reviewerId: get().reviewerId, at: addMs(get().data.clock, MINUTE) });

      const idOf = (key: string): string | undefined =>
        getSeed().idByKey.get(key) ?? get().feed.arrived.find((arrival) => arrival.key === key)?.requestId;

      const arrive = (entry: IncomingEntry, gap?: number): RequestResult => {
        const { data } = get();
        const id = nextRequestId(data);
        const request = toRequest(entry, id, arrivalTime(data.clock, entry, gap), "stream", idOf);
        const result = run({ type: "submit", request });
        if (!result.ok) return result;
        set(({ feed }) => {
          const arrived = [...feed.arrived, { key: entry.key, requestId: id }];
          return { feed: feedState(arrived, id, feed.playing && arrived.length < INCOMING.length) };
        });
        return { ok: true, requestId: id };
      };

      return {
        ...openingSession(),
        ready: false,

        arriveNext() {
          const arrived = new Set(get().feed.arrived.map(({ key }) => key));
          const next = INCOMING.find((entry) => !arrived.has(entry.key));
          if (!next) return { ok: false, message: "Every scripted request has arrived. Reset the demo to play them again." };
          return arrive(next);
        },
        arriveScenario(key) {
          const { entryKey } = SCENARIO_BY_KEY[key];
          const requestId = idOf(entryKey);
          return requestId ? { ok: true, requestId } : arrive(INCOMING_BY_KEY[entryKey], SCENARIO_GAP_MINUTES);
        },
        submit(purchase) {
          const { data } = get();
          const id = nextRequestId(data);
          const result = run({
            type: "submit",
            request: {
              linkedRequestIds: [],
              renewalOf: null,
              ...purchase,
              id,
              submittedAt: addMs(data.clock, MINUTE),
              source: "manual",
            },
          });
          return result.ok ? { ok: true, requestId: id } : result;
        },

        approve: (requestId, note) => run({ type: "approve", requestId, note, ...signed() }),
        deny: (requestId, note) => run({ type: "deny", requestId, note, ...signed() }),
        publishPolicy: (draft, note) => run({ type: "publishPolicy", draft, note, ...signed() }),
        setVendorStatus: (vendorId, status, note) =>
          run({ type: "setVendorStatus", vendorId, status, note, ...signed() }),
        editVendorNote: (vendorId, riskNote, riskLevel) =>
          run({ type: "editVendorNote", vendorId, riskNote, riskLevel, ...signed() }),
        addVendor(vendor) {
          const { reviewerId, at } = signed();
          const statusChangedBy = get().data.reviewers.find(({ id }) => id === reviewerId)?.name ?? "";
          return run({ type: "addVendor", vendor: { ...vendor, statusChangedAt: at, statusChangedBy }, reviewerId, at });
        },
        setAgentFrozen: (agentId, frozen, note) => run({ type: "setAgentFrozen", agentId, frozen, note, ...signed() }),
        recordExport: (label) => run({ type: "recordExport", label, ...signed() }),

        switchReviewer(reviewerId) {
          if (!get().data.reviewers.some(({ id }) => id === reviewerId)) {
            return { ok: false, message: "That person is not a reviewer in this workspace." };
          }
          set({ reviewerId });
          return { ok: true };
        },
        setPlaying: (playing) => set(({ feed }) => ({ feed: { ...feed, playing: playing && feed.remaining > 0 } })),
        dismissNotice: () => set({ notice: null }),
        resetDemo: () => set(openingSession()),
      };
    },
    {
      name: STORAGE_KEY,
      version: persistVersion,
      storage: sessionStorage,
      skipHydration: true,
      partialize: (state) => (state.ready ? toStoredSession(state) : null),
      merge(stored, current) {
        const restored = restoreSession(stored);
        // When another tab changed something, this tab keeps its own signed-in reviewer and keeps playing.
        const own = current.ready ? { reviewerId: current.reviewerId } : {};
        const feed = { ...restored.feed, playing: current.feed.playing && restored.feed.remaining > 0 };
        return { ...current, ...restored, ...own, feed, ready: true };
      },
      // A session that could not be used is replaced at once, so the notice does not come back on the next visit.
      onRehydrateStorage: () => (state) => {
        if (state?.notice) useConsole.setState({});
      },
    },
  ),
);
