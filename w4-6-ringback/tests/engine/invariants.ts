import { expect } from "vitest";
import type { RunInput } from "@/lib/engine";
import { resolveActivity } from "@/lib/resolve";
import { addMinutes, addSeconds } from "@/lib/time";
import { TRACK_STAGES, type Job, type SimRun, type TrackStage } from "@/lib/types";

/** How long a visit keeps a tech busy after the arrival window closes. */
const ON_SITE_MIN = 90;

const isTerminal = (kind: string) => kind === "job_created" || kind === "closed";

/** Every string a visitor can read somewhere on the screen. */
export function visibleText(run: SimRun): string[] {
  const found: string[] = [];
  const collect = (value: unknown): void => {
    if (typeof value === "string") found.push(value);
    else if (Array.isArray(value)) value.forEach(collect);
    else if (value && typeof value === "object") Object.values(value).forEach(collect);
  };
  for (const event of run.events) collect([event.summary, event.message?.text, event.fills]);
  collect([run.call.note, run.job?.note]);
  return found;
}

/** Two booked jobs for one tech whose arrival windows and work overlap. */
export function clashes(job: Job, others: readonly Job[]): Job[] {
  const { slot, techId } = job;
  if (!slot || !techId || job.status !== "booked") return [];
  const until = (candidate: NonNullable<Job["slot"]>) =>
    addMinutes(candidate.start, candidate.windowMin + ON_SITE_MIN);
  return others.filter(
    (other) =>
      other.callId !== job.callId &&
      other.status === "booked" &&
      other.techId === techId &&
      other.slot !== null &&
      other.slot.start < until(slot) &&
      slot.start < until(other.slot),
  );
}

/** What has to hold for any script under any settings. */
export function expectSoundRun(run: SimRun, { shop, settings, jobs, scenario }: RunInput): void {
  const { events, call, job } = run;
  const [ring, missed, texted] = events;
  const last = events.at(-1);

  // Order and identity.
  expect(ring?.kind).toBe("ring");
  expect(ring?.playAtMs).toBe(0);
  expect(ring?.offsetSec).toBe(-scenario.ringSec);
  expect(missed?.kind).toBe("missed");
  expect(missed?.at).toBe(run.missedAt);
  expect(texted?.message?.from).toBe("ringback");
  expect(new Set(events.map((event) => event.id)).size).toBe(events.length);
  const messages = events.flatMap((event) => (event.message ? [event.message] : []));
  expect(new Set(messages.map((message) => message.id)).size).toBe(messages.length);
  expect(messages.filter((message) => message.text.trim() === "")).toEqual([]);

  // Both clocks only move forward.
  for (const [index, event] of events.entries()) {
    const before = events[index - 1];
    expect(event.at).toBe(addSeconds(run.missedAt, event.offsetSec));
    if (event.message) expect(event.message.at).toBe(event.at);
    if (!before) continue;
    expect(event.playAtMs).toBeGreaterThanOrEqual(before.playAtMs);
    expect(event.at >= before.at).toBe(true);
  }
  expect(run.totalMs).toBe(last?.playAtMs);

  // The text-back wait is played in real time.
  expect((texted?.playAtMs ?? 0) - (missed?.playAtMs ?? 0)).toBe(scenario.textBackSec * 1000);
  expect(texted?.offsetSec).toBe(scenario.textBackSec);
  expect(texted?.message?.text).toMatch(/STOP/i);

  // It ends once, at the end.
  expect(events.filter((event) => isTerminal(event.kind))).toEqual([last]);

  // The lamps light once each, left to right, and agree with what the call log will say.
  const lit = events.flatMap((event) => (event.lights ? [event.lights] : []));
  expect(lit).toEqual(TRACK_STAGES.filter((stage) => lit.includes(stage)));
  const { calls } = resolveActivity({ shop, settings, calls: [call], jobs: job ? [job] : [] });
  expect(lit.at(-1)).toBe(calls[0]?.stage satisfies TrackStage | null | undefined);

  // Nothing half filled in reaches the screen.
  for (const text of visibleText(run)) {
    expect(text).not.toMatch(/[{}]|undefined|\bnull\b|NaN|Infinity|\[object/);
    expect(text).not.toMatch(/ {2}|\s[,.!?]|\.\.(?!\.)|^\s|\s$/);
  }
  // One sentence each, except that people may text two and a script may tell the owner two.
  const sentences = (text: string) => text.split(/[.!?] (?=\p{Lu})/u).length;
  for (const event of events) {
    expect(event.summary).toMatch(/[.!?…”)]$/);
    if (event.message) continue;
    const told = scenario.steps.map((step) => (step.do === "escalate" ? step.summary : ""));
    const allowed = event.kind === "owner_alerted" ? Math.max(1, ...told.map(sentences)) : 1;
    expect(sentences(event.summary), event.summary).toBeLessThanOrEqual(allowed);
  }

  // The sheet, the log and the board tell one story.
  const sheet = Object.assign({}, ...events.map((event) => event.fills)) as Record<string, unknown>;
  expect(call.thread).toEqual(messages);
  expect(call.replied).toBe(messages.some((message) => message.from === "caller"));
  expect(call.jobId).toBe(job?.id ?? null);
  expect(call.result === "job").toBe(job !== null);
  expect(sheet.ownerAlert === null).toBe(
    events.every((event) => event.kind !== "owner_alerted") && isTerminal(last?.kind ?? ""),
  );
  if (!job) {
    expect(last?.kind).toBe("closed");
    expect(sheet.closing).toBeTruthy();
    expect(sheet.jobId).toBeUndefined();
    return;
  }
  expect(last?.kind).toBe("job_created");
  expect(sheet).toMatchObject({ jobId: job.id, status: job.status, caller: job.customer });
  expect(job.callId).toBe(call.id);
  expect(job.createdAt).toBe(last?.at);
  expect(job.ownerAlerted).toBe(events.some((event) => event.kind === "owner_alerted"));
  expect(job.urgency).toBe(call.urgency);
  if (sheet.urgency !== undefined) expect(sheet.urgency).toBe(job.urgency);
  if (job.address !== null && sheet.address !== undefined) expect(sheet.address).toBe(job.address);
  if (job.status === "booked") {
    expect(job.address).toBeTruthy();
    expect(job.slot).toEqual(sheet.slotPicked);
    expect(shop.techs.find((tech) => tech.id === job.techId)?.name ?? null).toBe(sheet.techName);
    expect(clashes(job, jobs)).toEqual([]);
  } else {
    expect([job.slot, job.techId]).toEqual([null, null]);
  }
}
