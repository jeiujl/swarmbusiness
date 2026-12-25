import type { Repeat, SimTime } from "@/lib/sim/types";

/*
 * Things that run without being asked each time: when this happens, only if
 * that, do these, and ask first or don't.
 */

export type Trigger =
  /** At a time. `minute` counts from midnight; `weekday` (0 is Sunday) is for weekly, `day` for monthly. */
  | { type: "time"; repeat: Repeat; minute: number; weekday?: number; day?: number }
  /** Around something on the calendar. Negative minutes are before it starts. */
  | { type: "event"; match: "any" | "with-people" | "contains"; text?: string; offset: number }
  | { type: "arrives"; what: "package" | "receipt" | "invite" | "bill" }
  | { type: "price"; item: string; below: number }
  | { type: "place"; when: "arrive" | "leave"; where: string }
  | { type: "text"; contains: string };

export type Condition =
  | { type: "weekdays" }
  | { type: "weekends" }
  | { type: "between"; from: number; to: number }
  | { type: "person"; name: string }
  | { type: "not-busy" };

export type Action =
  | { type: "briefing" }
  | { type: "prep" }
  /** Text the owner. */
  | { type: "text-me"; text: string }
  /** Text or email someone else. Always subject to `approval`. */
  | { type: "message"; to: string; via: "text" | "email"; text: string }
  | { type: "task"; title: string }
  | { type: "event"; title: string; minutes: number }
  | { type: "split"; with: string }
  | { type: "wait"; minutes: number };

/** always: draft it and wait. first: ask once, then carry on. never: only allowed when nothing leaves the owner's own accounts. */
export type AskFirst = "always" | "first" | "never";

export type AutomationRun = {
  id: string;
  at: SimTime;
  outcome: "done" | "waiting" | "skipped" | "failed";
  /** What happened, or why it didn't. */
  note: string;
};

export type Automation = {
  id: string;
  name: string;
  on: boolean;
  trigger: Trigger;
  conditions: Condition[];
  actions: Action[];
  approval: AskFirst;
  createdAt: SimTime;
  runs: AutomationRun[];
  /** Part of the sample data rather than made by the visitor. */
  seeded?: boolean;
};

/** True when something would reach another person, so `never` isn't allowed. */
export const reachesOthers = (a: Pick<Automation, "actions">) => a.actions.some((x) => x.type === "message" || x.type === "split");
