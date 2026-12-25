/** Old saves, damaged saves and files from anywhere must never break the app. */

import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { INDUSTRIES, VERTICALS } from "@/lib/data";
import { type Scene, WORKSPACE_RULES, broken } from "@/lib/data/workspace-rules";
import { type Lead, VERTICAL_IDS, type Workspace } from "@/lib/types";
import { changesIn } from "./changes";
import { EMPTY_PROSPECT, bringUpToDate, readSaved, writeSaved } from "./formats";
import { plantAll } from "./persistence";
import { usePulse } from "./pulse";

process.env.TZ = "America/Chicago";

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;
const NOW = new Date(2027, 2, 9, 14, 20).getTime();
const EMPTY = { verticalId: "roofing", prospect: EMPTY_PROSPECT, workspaces: {} };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  usePulse.setState({
    verticalId: "roofing",
    prospect: EMPTY_PROSPECT,
    workspaces: plantAll(NOW),
  });
});
afterEach(() => {
  process.env.TZ = "America/Chicago";
});
afterAll(() => {
  vi.useRealTimers();
});

const roofing = () => usePulse.getState().workspaces.roofing;

/** A lead that was moved, and a note. */
function work() {
  const { moveLead, addNote } = usePulse.getState();
  const [leadId] = roofing().board.quoted;
  moveLead(leadId, "won");
  addNote(leadId, "Signed at the kitchen table.");
  return leadId;
}

describe("what this browser kept", () => {
  it.each([
    ["nothing", null],
    ["an empty text", ""],
    ["half a file", '{"state":{"verticalId":"meds'],
    ["a word", "undefined"],
    ["a number", "42"],
    ["a list", "[]"],
    ["an empty object", "{}"],
    ["no state", '{"state":null,"version":2}'],
    ["a list for a state", '{"state":[1,2],"version":2}'],
    ["an industry we do not have", '{"state":{"verticalId":"bakery"},"version":2}'],
    ["a name from the object itself", '{"state":{"verticalId":"constructor"},"version":2}'],
    ["numbers for words", '{"state":{"prospect":{"business":7,"city":null}},"version":2}'],
    ["a list of workspaces", '{"state":{"workspaces":[]},"version":2}'],
    ["a workspace that is a word", '{"state":{"workspaces":{"roofing":"x"}},"version":2}'],
  ])("starts clean from %s", (_, json) => {
    expect(readSaved(json)).toEqual(EMPTY);
  });

  it("keeps the industry and the names from version 1, and lets its stale leads go", () => {
    const version1 = {
      state: {
        verticalId: "cleaning",
        workspaces: structuredClone(plantAll(NOW - 9 * DAY)),
        prospect: { ...EMPTY_PROSPECT, business: "Test & Sons" },
        savedAt: NOW - 9 * DAY,
      },
      version: 1,
    };
    expect(readSaved(JSON.stringify(version1))).toEqual({
      verticalId: "cleaning",
      prospect: { ...EMPTY_PROSPECT, business: "Test & Sons" },
      workspaces: {},
    });
  });

  it("does the same with a save from a version that does not exist yet", () => {
    work();
    const state = { ...EMPTY, workspaces: { roofing: changesIn("roofing", roofing(), NOW)! } };
    expect(readSaved(writeSaved({ ...state, verticalId: "roofing" })).workspaces).not.toEqual({});
    expect(readSaved(JSON.stringify({ state, version: 3 }))).toEqual(EMPTY);
  });

  it("loses only the industry that is damaged", () => {
    work();
    usePulse.getState().setVertical("medspa");
    usePulse.getState().setRoi({ avgTicket: 500 });
    const { workspaces } = usePulse.getState();
    const medspa = changesIn("medspa", workspaces.medspa, NOW)!;
    const saved = { ...EMPTY, verticalId: "medspa" as const };
    const json = writeSaved({
      ...saved,
      workspaces: { medspa, roofing: { ...changesIn("roofing", roofing(), NOW)!, asOf: NaN } },
    });
    expect(readSaved(json).workspaces).toEqual({ medspa: JSON.parse(JSON.stringify(medspa)) });
  });

  it("lets go of changes that no longer fit the app", () => {
    const leadId = work();
    const changes = changesIn("roofing", roofing(), NOW)!;
    expect(bringUpToDate("roofing", changes, NOW)!.leads[leadId].stage).toBe("won");

    const lead = changes.leads[leadId];
    const edited = { [leadId]: ["serviceId"] };
    const leads = { [leadId]: { ...lead, serviceId: "chimney-sweeping" } };
    expect(bringUpToDate("roofing", { ...changes, leads, edited }, NOW)).toBeNull();
    /* An event for somebody who does not exist belongs to nobody, and goes. */
    const events = { ...changes.events, roofing_nobody: changes.events[leadId] };
    expect(bringUpToDate("roofing", { ...changes, events }, NOW)?.events).not.toHaveProperty(
      "roofing_nobody",
    );
  });

  it("does not hang on dates from another age", () => {
    work();
    const changes = changesIn("roofing", roofing(), NOW)!;
    for (const asOf of [0, -1, 8.64e15, 1e300]) {
      const json = writeSaved({ ...readSaved(null), workspaces: { roofing: { ...changes, asOf } } });
      expect(readSaved(json)).toEqual(EMPTY);
    }
  });
});

/* ------------------------------------------------------------------ */

describe("a file somebody picked", () => {
  const damage = (change: (file: ReturnType<typeof JSON.parse>) => void): string => {
    const file = JSON.parse(usePulse.getState().exportJson());
    change(file);
    return JSON.stringify(file);
  };
  const firstLead = (workspace: Workspace): Partial<Lead> => Object.values(workspace.leads)[0];

  const DAMAGED = `That file is damaged. In ${VERTICALS.roofing.label}, `;
  it.each([
    ["is a photo", () => "\x89PNG\r\n", "Its contents are not readable. Pick a file PulseDesk exported."],
    ["was cut off", () => usePulse.getState().exportJson().slice(0, 900), "Its contents are not readable. Pick a file PulseDesk exported."],
    ["is empty", () => "", "Its contents are not readable. Pick a file PulseDesk exported."],
    ["is from another program", () => '{"name":"package.json"}', "That file is not a PulseDesk export."],
    ["is a list", () => "[]", "That file is not a PulseDesk export."],
    ["has no workspaces", () => damage((file) => delete file.workspaces), "That file is not a PulseDesk export."],
    ["has no industry", () => damage((file) => (file.workspaces = {})), "There is no workspace in that file."],
    ["is from the future", () => damage((file) => (file.version = 3)), "That file comes from a newer version of PulseDesk."],
    ["has a trade we do not know", () => damage((file) => (file.workspaces.bakery = {})), "That file has an industry this app does not have: bakery."],
    ["lacks the board", () => damage(({ workspaces }) => delete workspaces.roofing.board), `${DAMAGED}board is missing or wrong.`],
    [
      "has a lead without a phone",
      () => damage(({ workspaces }) => delete firstLead(workspaces.roofing).phone),
      new RegExp(`^${DAMAGED}leads\\.roofing_[\\w-]+\\.phone is missing or wrong\\.$`),
    ],
    [
      "has a visit for a stranger",
      () => damage(({ workspaces }) => (workspaces.roofing.appointments[2].leadId = "roofing_x")),
      `${DAMAGED}appointments.2.leadId is missing or wrong.`,
    ],
    [
      "has a visit in the year 5138",
      () => damage(({ workspaces }) => (workspaces.roofing.appointments[0].startAt = 1e14)),
      `${DAMAGED}appointments.0.startAt is missing or wrong.`,
    ],
  ])("is refused when it %s, and nothing changes", (_, json, error) => {
    const text = json();
    const before = usePulse.getState();
    const result = usePulse.getState().importJson(text);
    expect(result).toEqual({ ok: false, error: expect.stringMatching(error) });
    expect(usePulse.getState()).toBe(before);
  });

  const scene = (id: (typeof VERTICAL_IDS)[number], workspace: Workspace): Scene => ({
    vertical: VERTICALS[id],
    industry: INDUSTRIES[id],
    now: Date.now(),
    workspace,
  });
  const expectSound = () => {
    const { workspaces } = usePulse.getState();
    const scenes = VERTICAL_IDS.map((id) => ({ name: id, scene: scene(id, workspaces[id]) }));
    for (const [name, rule] of Object.entries(WORKSPACE_RULES)) {
      expect(broken(scenes, rule), name).toEqual([]);
    }
  };

  it("brings back exactly what was exported", () => {
    const leadId = work();
    usePulse.getState().setVertical("injury-law");
    usePulse.getState().setProspect({ business: "Test & Sons", callerName: "Sam" });
    const before = usePulse.getState();
    const json = before.exportJson();
    usePulse.getState().resetAll();
    usePulse.getState().setVertical("medspa");
    expect(roofing().leads[leadId].stage).toBe("quoted");

    expect(usePulse.getState().importJson(json)).toEqual({ ok: true });
    const { verticalId, prospect, workspaces } = usePulse.getState();
    expect({ verticalId, prospect }).toEqual({
      verticalId: "injury-law",
      prospect: before.prospect,
    });
    expect(workspaces).toEqual(before.workspaces);
  });

  it("is as fresh as the day it was made when it is opened weeks later", () => {
    const leadId = work();
    const json = usePulse.getState().exportJson();
    vi.setSystemTime(NOW + 23 * DAY + 3 * HOUR);
    expect(usePulse.getState().importJson(json)).toEqual({ ok: true });
    expectSound();
    const { leads, events } = roofing();
    expect(leads[leadId].stage).toBe("won");
    expect(events[leadId].at(-1)).toMatchObject({ kind: "note", author: "You" });
    const newest = Math.max(...Object.values(leads).map((lead) => lead.createdAt));
    expect(Date.now() - newest).toBeLessThan(10 * 60_000);
  });

  it("can come from another time zone", () => {
    const leadId = work();
    const json = usePulse.getState().exportJson();
    process.env.TZ = "America/Los_Angeles";
    vi.setSystemTime(NOW + 6 * DAY);
    expect(usePulse.getState().importJson(json)).toEqual({ ok: true });
    const { leads, appointments } = roofing();
    expect(leads[leadId].stage).toBe("won");
    const inOrder = WORKSPACE_RULES["keeps every history in order and never ahead of now"];
    expect(broken([{ name: "", scene: scene("roofing", roofing()) }], inOrder)).toEqual([]);
    const ahead = appointments.filter(({ status }) => status === "held" || status === "confirmed");
    for (const { startAt } of ahead) expect(startAt).toBeGreaterThan(Date.now());
  });

  it("can hold one industry, with nothing of our sample in it", () => {
    const { medspa } = usePulse.getState().workspaces;
    const [lead] = Object.values(medspa.leads).filter(({ kind }) => kind === "lead");
    const id = "medspa_from-the-server";
    const workspace: Workspace = {
      leads: { [id]: { ...lead, id, sequence: undefined, duplicateOf: undefined } },
      board: { new: [], qualified: [], booked: [], quoted: [], won: [], lost: [], [lead.stage]: [id] },
      events: { [id]: medspa.events[lead.id] },
      appointments: [],
      quotes: [],
      sequences: medspa.sequences,
      roi: { ...medspa.roi, avgTicket: 612 },
    };
    const json = JSON.stringify({ app: "pulsedesk", version: 2, workspaces: { medspa: workspace } });
    const before = roofing();
    vi.setSystemTime(NOW + 2 * DAY);
    expect(usePulse.getState().importJson(json)).toEqual({ ok: true });
    const { verticalId, workspaces } = usePulse.getState();
    expect(verticalId).toBe("medspa");
    expect(workspaces.roofing).toBe(before);
    expect(Object.keys(workspaces.medspa.leads)).toEqual([id]);
    expect(workspaces.medspa.roi.avgTicket).toBe(612);
    expect(workspaces.medspa.leads[id].createdAt).toBe(lead.createdAt + 2 * DAY);

    /* It stays that way after a reload: none of our sample people move in. */
    const changes = changesIn("medspa", workspaces.medspa, Date.now())!;
    const again = bringUpToDate("medspa", JSON.parse(JSON.stringify(changes)), NOW + 5 * DAY)!;
    expect(Object.keys(again.leads)).toEqual([id]);
  });
});
