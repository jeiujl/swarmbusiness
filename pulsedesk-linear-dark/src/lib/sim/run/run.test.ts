/**
 * A run has to hold together whatever somebody writes and whenever they write it, so
 * these check every scenario and every message we have, at awkward moments, and list
 * whatever breaks a rule.
 */

import { describe, expect, it } from "vitest";
import { INDUSTRIES, buildWorkspace } from "@/lib/data";
import { startsOn } from "@/lib/data/calendar";
import { WORKSPACE_RULES } from "@/lib/data/workspace-rules";
import { SCENARIOS, scenarioFor } from "@/lib/sim/scenarios";
import FRESH from "@/lib/sim/trades/fresh-messages.fixture.json";
import DOSSIER from "@/lib/sim/trades/messages.fixture.json";
import { SIM_STEP_KEYS } from "@/lib/sim/types";
import { STAGE_KEYS, type TimelineEvent, VERTICAL_IDS, type VerticalId, type Workspace } from "@/lib/types";
import { leadBundle } from "./lead";
import { momentAt, nextChange } from "./moment";
import { type RunPlan, endOf, planRun } from "./plan";

process.env.TZ = "America/Chicago";

const NOBODY = { business: "", contact: "", city: "", callerName: "", callerCompany: "" };
const KINDS = ["missed_call", "web_lead"] as const;
const HOUR = 3_600_000;

const MOMENTS: Record<string, Date> = {
  "a Tuesday morning": new Date(2027, 8, 21, 10, 0),
  "a Friday at closing time": new Date(2027, 3, 16, 17, 0),
  "a Saturday night": new Date(2027, 6, 17, 22, 40),
  Christmas: new Date(2026, 11, 25, 9, 0),
  "the night the clocks go forward": new Date(2027, 2, 14, 1, 30),
  "the night the clocks go back": new Date(2027, 10, 7, 1, 30),
  "the last minute of a year": new Date(2027, 11, 31, 23, 59),
};

const WORDS: Record<VerticalId, string[]> = Object.fromEntries(
  VERTICAL_IDS.map((id) => [
    id,
    [
      ...KINDS.flatMap((kind) => SCENARIOS[id][kind].map(({ text }) => text)),
      ...[...DOSSIER[id], ...FRESH[id]].map(({ text }) => text),
      "STOP",
      "?",
      "👍",
      "a".repeat(600),
      "{business} {first} {slot}",
    ],
  ]),
) as Record<VerticalId, string[]>;

interface Case {
  name: string;
  plan: RunPlan;
  workspace: Workspace;
}

const CASES: Case[] = Object.entries(MOMENTS).flatMap(([moment, at]) =>
  VERTICAL_IDS.flatMap((id) => {
    const workspace = buildWorkspace(id, at.getTime());
    return KINDS.flatMap((kind) =>
      WORDS[id].map((text, seed) => ({
        name: `${id}, ${kind}, ${moment}: "${text.slice(0, 60)}"`,
        workspace,
        plan: planRun({ verticalId: id, kind, text, workspace, prospect: NOBODY, now: at.getTime(), seed }),
      })),
    );
  }),
);

/** Runs a check on every case and lists each distinct problem once. */
function everywhere(check: (item: Case, report: (problem: string) => void) => void) {
  const problems = new Map<string, string>();
  for (const item of CASES) {
    check(item, (problem) => {
      if (!problems.has(problem)) problems.set(problem, item.name);
    });
  }
  expect([...problems].slice(0, 20).map(([problem, name]) => `${problem} (${name})`)).toEqual([]);
}

const fromAi = ({ transcript }: RunPlan) => transcript.filter(({ from }) => from === "ai");

describe("the clock", () => {
  it("sends the first text at about one second and is done in about four", () => {
    everywhere(({ plan }, report) => {
      if (plan.firstTextMs < 950 || plan.firstTextMs > 1120) report(`first text at ${plan.firstTextMs}`);
      if (plan.totalMs < 3500 || plan.totalMs > 4150) report(`takes ${plan.totalMs}`);
    });
  });

  it("has seven steps, one after the other, that together take the whole time", () => {
    everywhere(({ plan }, report) => {
      let at = 0;
      for (const key of SIM_STEP_KEYS) {
        if (plan.timing[key].atMs !== at) report(`${key} does not start when the one before it ends`);
        at = endOf(plan, key);
      }
      if (at !== plan.totalMs) report("the steps do not add up to the total");
    });
  });

  it("gives the same run for the same message and seed", () => {
    const { plan, workspace } = CASES[0];
    const { scene, kind } = plan;
    const input = { verticalId: scene.verticalId, kind, text: scene.words, workspace, prospect: NOBODY, now: scene.now, seed: 0 };
    expect(planRun(input).transcript).toEqual(plan.transcript);
    expect(planRun(input).timing).toEqual(plan.timing);
  });
});

describe("the texts", () => {
  it("come in order, and never at the same moment", () => {
    everywhere(({ plan }, report) => {
      plan.transcript.forEach(({ atMs, body }, i) => {
        if (i > 0 && atMs <= plan.transcript[i - 1].atMs) report(`"${body}" is not after the text before it`);
        if (atMs > plan.totalMs) report(`"${body}" comes after the end`);
        if (body.trim() === "") report("has an empty text");
      });
    });
  });

  it("say first who it is, for whom, and how to stop", () => {
    everywhere(({ plan }, report) => {
      const [first] = fromAi(plan);
      const { verticalId, topic } = plan.scene;
      if (!/\{business\}/.test(first.body)) report(`no business: "${first.body}"`);
      /* Somebody whose first word is STOP gets one line that says it worked, and nothing else. */
      if (plan.kind === "web_lead" && topic.id === "opt-out") return;
      if (!/AI assistant|asistente de IA/.test(first.body)) report(`no AI assistant: "${first.body}"`);
      if (topic.id !== "wrong-number" && !/STOP/.test(first.body)) report(`no way to stop: "${first.body}"`);
      if (verticalId === "injury-law" && !/not a lawyer|no soy abogad/i.test(first.body)) {
        report(`does not say it is no lawyer: "${first.body}"`);
      }
    });
  });

  it("ask one thing at a time and fit in a text", () => {
    everywhere(({ plan }, report) => {
      for (const { body } of fromAi(plan)) {
        if ((body.match(/\?/g)?.length ?? 0) > 1) report(`two questions: "${body}"`);
        if (body.length > 300) report(`${body.length} characters: "${body}"`);
      }
    });
  });

  it("leave only tokens the screen fills in, and nothing half said", () => {
    everywhere(({ plan }, report) => {
      for (const { body } of fromAi(plan)) {
        const unknown = body.match(/\{(?!business|agent|owner|city|phone)\w*\}/);
        if (unknown) report(`${unknown[0]} in "${body}"`);
        if (/undefined|NaN|\[object|\s{2}|\s[.,?]|—/.test(body)) report(`reads wrong: "${body}"`);
      }
    });
  });

  it("answer in the language somebody wrote in", () => {
    everywhere(({ plan }, report) => {
      if (plan.scene.understanding.language !== "es") return;
      const afterTheirs = plan.transcript.slice(plan.transcript.findIndex(({ from }) => from === "customer"));
      for (const { from, body } of afterTheirs) {
        if (from === "ai" && /\b(the|you|your|is|which|works)\b/i.test(body.replace(/\{\w+\}/g, ""))) {
          report(`English in "${body}"`);
        }
      }
    });
  });
});

describe("what happens next", () => {
  it("never books somebody who may be in danger", () => {
    const dangerous = new Set(
      VERTICAL_IDS.flatMap((id) => FRESH[id])
        .filter((message) => "danger" in message)
        .map(({ text }) => text),
    );
    expect(dangerous.size).toBeGreaterThan(30);
    everywhere(({ plan }, report) => {
      if (dangerous.has(plan.scene.words) && plan.scene.topic.outcome === "booked") report("booked a danger");
    });
  });

  it("offers only times that are open, and books one of them", () => {
    everywhere(({ plan, workspace }, report) => {
      const { booking, industry, person, now } = plan.scene;
      if (!booking) return;
      const { openings, startAt, visit } = booking;
      if (!openings.slots.some((slot) => slot === startAt)) report("books a time it did not offer");
      for (const slot of openings.slots) {
        if (slot < now + HOUR) report("offers a time that is about to start");
        if (!startsOn(industry.schedule, new Date(slot), visit.minutes).includes(slot)) report("offers an odd time");
        const clash = workspace.appointments.find(
          (item) =>
            item.assigneeId === person?.id &&
            item.status !== "cancelled" &&
            item.startAt < slot + visit.minutes * 60_000 &&
            slot < item.startAt + item.durationMin * 60_000,
        );
        if (clash) report(`offers a time that belongs to ${clash.customer}`);
      }
    });
  });

  it("sends nobody without heat or air to a visit days away", () => {
    everywhere(({ plan }, report) => {
      const { topic, booking, now } = plan.scene;
      if (topic.canWait && booking && booking.startAt - now > (topic.canWait + 12) * HOUR) {
        report(`waits ${Math.round((booking.startAt - now) / HOUR)} hours`);
      }
    });
    const onCall = CASES.filter(({ plan }) => plan.scene.topic.id === "on-call");
    expect(onCall.length).toBeGreaterThan(0);
    for (const { plan } of onCall) {
      expect(plan.scene.person?.role).toMatch(/hvac|service/i);
      expect(plan.transcript.map(({ body }) => body).join(" ")).toMatch(/on call|de guardia/);
    }
  });

  it("puts every visit and every hand-off in the hands of somebody on the team", () => {
    everywhere(({ plan }, report) => {
      const { topic, person, booking } = plan.scene;
      if (topic.outcome === "declined" ? person : !person) report(`${topic.outcome} with ${person?.name}`);
      if ((topic.outcome === "booked") !== (booking !== undefined)) report("booked without a visit, or the reverse");
    });
  });
});

describe("the steps", () => {
  it("are each pending, then active, then done", () => {
    const { plan } = CASES[0];
    const { calendar } = plan.timing;
    const stateAt = (ms: number) => momentAt(plan, ms).steps.map(({ state }) => state).join(" ");
    expect(stateAt(0)).toBe("active pending pending pending pending pending pending");
    expect(stateAt(calendar.atMs - 1)).toBe("done done done active pending pending pending");
    expect(stateAt(calendar.atMs)).toBe("done done done done active pending pending");
    expect(stateAt(plan.totalMs)).toBe("done done done done done done done");
  });

  it("say what they found once they are done, and nothing before", () => {
    everywhere(({ plan }, report) => {
      for (const step of momentAt(plan, plan.totalMs).steps) {
        if (step.state !== "done" && step.state !== "skipped") report(`${step.key} is ${step.state} at the end`);
        if (step.detail === "") report(`${step.key} found nothing to say`);
        if (/undefined|NaN|\{(?!business|agent|owner|city|phone)/.test(`${step.label} ${step.detail}`)) {
          report(`${step.key} reads wrong: "${step.label}: ${step.detail}"`);
        }
      }
      for (const { state, detail } of momentAt(plan, 0).steps) {
        if (state !== "skipped" && detail !== "") report(`gives away "${detail}" at the start`);
      }
    });
  });

  it("skip the calendar only for a no", () => {
    everywhere(({ plan }, report) => {
      const skipped = momentAt(plan, plan.totalMs).steps.filter(({ state }) => state === "skipped");
      if (skipped.length > 0 !== (plan.scene.topic.outcome === "declined")) {
        report(`${plan.scene.topic.outcome} skips ${skipped.length} steps`);
      }
    });
  });

  it("only need the clock to look at the moments something changes", () => {
    const { plan } = CASES[0];
    const looks = [0];
    while (looks.at(-1)! < plan.totalMs) looks.push(nextChange(plan, looks.at(-1)!));
    looks.slice(1).forEach((ms, i) => {
      expect(momentAt(plan, ms - 1)).toEqual(momentAt(plan, looks[i]));
      expect(momentAt(plan, ms)).not.toEqual(momentAt(plan, looks[i]));
    });
  });
});

describe("the lead", () => {
  const { DateTimeFormat } = Intl;
  it("is in a zone with daylight saving", () => {
    expect(new DateTimeFormat().resolvedOptions().timeZone).toBe("America/Chicago");
  });

  /** The workspace after this one run. */
  function after({ plan, workspace }: Case, id: string): Workspace {
    const { lead, events, appointment } = leadBundle(plan, id);
    const visit = appointment && { ...appointment, id: `apt_${id}`, leadId: id };
    const history = events.map((event, i) => ({
      ...event,
      ...(event.kind === "booking" && { appointmentId: `apt_${id}` }),
      id: `evt_${id}_${i}`,
    })) as TimelineEvent[];
    return {
      ...workspace,
      leads: { ...workspace.leads, [id]: lead },
      events: { ...workspace.events, [id]: history },
      appointments: visit ? [...workspace.appointments, visit] : workspace.appointments,
      board: Object.fromEntries(
        STAGE_KEYS.map((stage) => [
          stage,
          lead.kind === "lead" && lead.stage === stage
            ? [id, ...workspace.board[stage]]
            : workspace.board[stage],
        ]),
      ) as Workspace["board"],
    };
  }

  for (const [name, rule] of Object.entries(WORKSPACE_RULES)) {
    it(name, () => {
      everywhere((item, report) => {
        const { verticalId, now } = item.plan.scene;
        const id = `${verticalId}_sim`;
        const industry = INDUSTRIES[verticalId];
        const workspace = after(item, id);
        /* The sample leads have a test of their own. This one only looks at ours. */
        const ours = {
          ...workspace,
          leads: { [id]: workspace.leads[id] },
          events: { [id]: workspace.events[id] },
          board: Object.fromEntries(
            STAGE_KEYS.map((stage) => [stage, workspace.board[stage].filter((card) => card === id)]),
          ) as Workspace["board"],
          quotes: [],
          appointments: workspace.appointments.map((visit) =>
            visit.leadId === id ? visit : { ...visit, leadId: null },
          ),
        };
        rule({ vertical: industry.config, industry, now: now + item.plan.totalMs, workspace: ours }, report);
      });
    });
  }

  it("tells one story: stage, answers, visit and history agree", () => {
    everywhere(({ plan }, report) => {
      const { lead, events, appointment } = leadBundle(plan, `${plan.scene.verticalId}_sim`);
      const { outcome, kind = "lead" } = plan.scene.topic;
      const moves = events.filter((event) => event.kind === "stage");
      if (kind === "lead") {
        const stage = { booked: "booked", handoff: "new", declined: "lost" }[outcome];
        if (lead.stage !== stage) report(`${outcome} ends up in ${lead.stage}`);
        if (moves[0]?.from !== null || moves.at(-1)?.to !== stage) report("history does not lead to its stage");
        moves.slice(1).forEach((move, i) => {
          if (move.from !== moves[i].to) report(`jumps from ${moves[i].to} to ${move.to}`);
        });
      } else if (moves.length > 0) report(`${kind} moves on the board`);
      if ((lead.stage === "lost") !== (lead.lostReason !== undefined)) report("lost without a reason, or the reverse");
      if ((outcome === "handoff") !== (lead.needsHuman !== undefined)) report("needs a person without a reason, or the reverse");
      if ((outcome === "booked") !== (appointment !== undefined)) report("booked without a visit, or the reverse");
      if (outcome === "booked" && lead.value === 0 && lead.valueNote !== "Not known yet") {
        report("books a visit that is worth nothing");
      }
      if (lead.score < 0 || lead.score > 100) report(`score ${lead.score}`);
    });
  });

  it("reads like the other contacts", () => {
    everywhere(({ plan }, report) => {
      const { lead } = leadBundle(plan, `${plan.scene.verticalId}_sim`);
      const said = [lead.need, lead.summary, lead.needsHuman, lead.valueNote, lead.lostReason, ...lead.tags];
      if (!/^\(\d{3}\) 555-01\d\d$/.test(lead.phone)) report(`phone ${lead.phone}`);
      if (lead.need.length > 70) report(`need is ${lead.need.length} characters: "${lead.need}"`);
      if (lead.summary.length > 260) report(`summary is ${lead.summary.length} characters: "${lead.summary}"`);
      for (const text of said) {
        if (/undefined|NaN|\{|—|\s{2}|\.\.|!/.test(text ?? "")) report(`reads wrong: "${text}"`);
      }
    });
  });

  it("can be played back: the steps to the first text, ending when it went out", () => {
    everywhere(({ plan }, report) => {
      const { lead, events } = leadBundle(plan, `${plan.scene.verticalId}_sim`);
      const steps = events.filter((event) => event.kind === "ai_step");
      const reply = events.find((event) => event.kind === "message" && event.direction === "out");
      if (steps.length < 5) report(`has ${steps.length} steps`);
      if (steps.at(-1)?.atMs !== lead.firstResponseMs) report("the steps do not end at the first text");
      if (reply?.at !== lead.createdAt + (lead.firstResponseMs ?? 0)) report("the first text has another time");
    });
  });

  it("sends nothing after somebody asked it to stop", () => {
    const stopped = CASES.filter(({ plan }) => plan.scene.topic.id === "opt-out");
    expect(stopped.length).toBeGreaterThan(0);
    for (const { plan } of stopped) {
      const { lead, events } = leadBundle(plan, "roofing_sim");
      expect(lead.textConsent).toBe("opted_out");
      expect(events.at(-1)?.kind).toBe("consent");
    }
  });
});

it("plans a run faster than one frame", () => {
  const [workspace, now] = [buildWorkspace("auto-body", MOMENTS.Christmas.getTime()), MOMENTS.Christmas.getTime()];
  const { text } = scenarioFor("auto-body", "missed_call", 0, now);
  const input = { verticalId: "auto-body", kind: "missed_call", text, workspace, prospect: NOBODY, now, seed: 1 } as const;
  planRun(input);
  const start = performance.now();
  for (let i = 0; i < 20; i++) planRun(input);
  expect((performance.now() - start) / 20).toBeLessThan(16);
});
