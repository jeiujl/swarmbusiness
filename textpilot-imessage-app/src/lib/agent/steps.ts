import { DAY, MINUTE } from "@/lib/sim/clock";
import { curl, isSensitive, slug } from "@/lib/sim/text";
import type { MemoryTopic, Repeat, SimTime } from "@/lib/sim/types";
import type { AgentStep } from "./types";

/*
 * A model's answer is untrusted input. Everything it asks for is checked here,
 * once on the server and again in the browser, and anything that doesn't fit is
 * dropped rather than repaired.
 */

const LIMIT = { say: 3, remember: 2, nudge: 2, event: 2, task: 5, offer: 1 } as const;
const TOPICS: readonly MemoryTopic[] = ["people", "preferences", "places", "routines", "work", "money", "you"];
const REPEATS: readonly Repeat[] = ["daily", "weekdays", "weekly", "monthly", "yearly"];

type Fields = Record<string, unknown>;
const fields = (v: unknown): Fields | null => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Fields) : null);

function text(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const s = curl(v.replace(/\s+/g, " ").trim());
  return s && s.length <= max && !isSensitive(s) ? s : null;
}

/** A whole minute between now and two years out. */
function moment(v: unknown, now: SimTime): SimTime | null {
  if (typeof v !== "number" || !Number.isFinite(v)) return null;
  const t = Math.round(v / MINUTE) * MINUTE;
  return t > now && t < now + 731 * DAY ? t : null;
}

/** Its own namespace, so a model can never overwrite something a scenario depends on. */
const keyFor = (title: string) => `ai-${slug(title)}`;

function read(v: unknown, now: SimTime): AgentStep | null {
  const s = fields(v);
  switch (s?.do) {
    case "say": {
      const line = text(s.text, 600);
      return line ? { do: "say", text: line } : null;
    }
    case "remember": {
      const m = fields(s.memory);
      const fact = text(m?.text, 120);
      if (!m || !fact) return null;
      const topic = TOPICS.find((x) => x === m.topic) ?? "you";
      const quote = text(m.quote, 200);
      return { do: "remember", memory: { key: keyFor(fact), topic, text: fact, ...(quote ? { quote } : null) } };
    }
    case "nudge": {
      const n = fields(s.nudge);
      const title = text(n?.title, 80);
      const at = moment(n?.at, now);
      if (!n || !title || at === null) return null;
      const repeat = REPEATS.find((x) => x === n.repeat);
      return { do: "nudge", nudge: { key: `r-${keyFor(title)}`, title, at, ...(repeat ? { repeat } : null), status: "scheduled" } };
    }
    case "event": {
      const e = fields(s.event);
      const title = text(e?.title, 80);
      const start = moment(e?.start, now);
      const end = moment(e?.end, now);
      if (!e || !title || start === null || end === null || end <= start || end - start > 14 * DAY) return null;
      const place = text(e.place, 80);
      return { do: "event", event: { key: keyFor(`${title}-${start}`), title, start, end, ...(place ? { place } : null), status: "confirmed" } };
    }
    case "task": {
      const k = fields(s.task);
      const title = text(k?.title, 120);
      if (!k || !title) return null;
      const due = moment(k.due, now);
      return { do: "task", task: { key: keyFor(title), title, ...(due === null ? null : { due }), done: false } };
    }
    case "offer": {
      const options = Array.isArray(s.options) ? s.options.flatMap((o) => text(o, 40) ?? []) : [];
      return options.length ? { do: "offer", options: [...new Set(options)].slice(0, 3) } : null;
    }
    default:
      return null;
  }
}

/** The usable part of a model's answer, or null when it has nothing to say. */
export function readSteps(value: unknown, now: SimTime): AgentStep[] | null {
  if (!Array.isArray(value)) return null;
  const count: Record<string, number> = {};
  const steps = value.slice(0, 24).flatMap((v) => {
    const step = read(v, now);
    if (!step) return [];
    count[step.do] = (count[step.do] ?? 0) + 1;
    return count[step.do] <= LIMIT[step.do] ? [step] : [];
  });
  return steps.some((s) => s.do === "say") ? steps : null;
}
