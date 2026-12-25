import { describe, expect, it } from "vitest";
import { chat, play } from "@/lib/sim/__tests__/helpers";
import { step } from "@/lib/sim/simulate";
import type { Task, World } from "@/lib/sim/types";
import { event, nudge } from "@/lib/sim/world";
import { agenda, askedFor, isTheirs, memoryRows, nudgeView, orderTasks, rules, sayLearned, sayNudgeTime, sayUntil, sayWas, suggestions, wet } from "../view";

const margins = (rows: { lead: { short: string; first: boolean } }[]) => rows.map((r) => (r.lead.first ? r.lead.short : ""));
const wetKeys = (w: World) => [...w.memories, ...w.nudges, ...w.events, ...w.tasks].filter((x) => wet(w).has(x.id)).map((x) => x.key.replace(/-\d+$/, "")).sort();

describe("what it remembers", () => {
  it("is grouped by topic, and names each topic once", () => {
    const rows = memoryRows(chat(["I’m vegetarian", "I take my coffee black"]));
    expect(margins(rows)).toEqual(["People", "Tastes", "", "", "Places"]);
    expect(rows.map((r) => r.lead.full)).toEqual(["People", "Tastes", "Tastes", "Tastes", "Places"]);
  });
});

describe("whose line it is", () => {
  it("is nobody’s until something is texted", () => {
    const w = chat([]);
    expect([...w.memories, ...w.nudges, ...w.events, ...w.tasks].some(isTheirs)).toBe(false);
    expect(wetKeys(w)).toEqual([]);
  });

  it("stays part of the sample when it’s only ticked by hand", () => {
    const w = step(chat([]), { t: "task", key: "passport" });
    expect(w.tasks.find((t) => t.key === "passport")).toMatchObject({ done: true });
    expect(w.tasks.some(isTheirs)).toBe(false);
  });

  it("is wet until a later text writes something else", () => {
    const booked = chat([play("dinner"), "Book it"]);
    expect(wetKeys(booked)).toEqual(["dinner-spot", "leave-table", "table"]);
    const asked = step(booked, { t: "text", text: "What’s tomorrow look like?" });
    expect(wetKeys(asked)).toEqual(["dinner-spot", "leave-table", "table"]);
    const told = step(asked, { t: "text", text: "I’m vegetarian" });
    expect(wetKeys(told)).toEqual(["diet"]);
  });
});

describe("nudges", () => {
  it("go soonest, waiting, done", () => {
    const w = chat(["Remind me to call mom at 6", play("flight"), "Keep watching", play("package"), "Text me when it lands"]);
    const { rows, live } = nudgeView(w);
    expect(margins(rows)).toEqual(["Today", "Sun", "Waiting", "Done"]);
    expect(rows.filter((r) => r.next).map((r) => r.nudge.title)).toEqual(["Call Mom"]);
    expect(live).toBe(3);
  });

  it("say when in words", () => {
    const w = chat(["Remind me to call mom at 6"]);
    const mom = w.nudges.find((n) => n.key !== "trash")!;
    expect(sayNudgeTime(mom)).toBe("6 PM");
    expect(sayUntil(mom.at!, w.now)).toBe("in 8 hours 19 minutes");
    expect(sayUntil(w.now, w.now)).toBe("now");
    expect(sayNudgeTime(nudge(w, "trash")!)).toBe("Sundays at 8 PM");
  });
});

describe("the calendar", () => {
  it("puts something that repeats on each day it lands, and counts it once", () => {
    const w = chat(["Yoga every tuesday at 7am"]);
    const yoga = agenda(w).rows.filter((r) => r.event.title === "Yoga");
    expect(yoga.length).toBeGreaterThan(0);
    expect(yoga.filter((r) => r.first)).toHaveLength(1);
    expect(new Set(yoga.map((r) => r.id)).size).toBe(yoga.length);
    expect(agenda(w).live).toBe(agenda(chat([])).live + 1);
  });

  it("says where a moved event was", () => {
    const w = chat(["Move the dentist to thursday at 10"]);
    const row = agenda(w).rows.find((r) => r.event.key === "dentist")!;
    expect(sayWas(row.was!, row.event.start, w.now)).toMatch(/^Tuesday at 9 AM$/);
    expect(agenda(chat([])).rows.every((r) => r.was === undefined)).toBe(true);
  });

  it("names what an event runs into, on both sides", () => {
    const w = chat(["Coffee with Jake today at 3:15", "Add it anyway"]);
    const clash = (title: RegExp) => agenda(w).rows.find((r) => title.test(r.event.title))?.clash;
    expect(clash(/^Coffee/)).toBe("Marlow Goods renewal");
    expect(clash(/^Marlow/)).toMatch(/^Coffee/);
    expect(clash(/^Design/)).toBeUndefined();
  });
});

describe("the to-do list", () => {
  const task = (id: string, due?: number, done = false): Task => ({ id, key: id, title: id, due, done, rev: 0 });
  const order = (tasks: Task[], resting: string[] = []) => orderTasks(tasks, new Set(resting)).map((t) => t.id);

  it("goes by date, then undated, then done", () => {
    expect(order([task("none"), task("done", 1, true), task("late", 1), task("soon", 5)])).toEqual(["late", "soon", "none", "done"]);
  });

  it("leaves one that was just ticked where it is for a moment", () => {
    expect(order([task("a", 1, true), task("b", 2)], ["a"])).toEqual(["a", "b"]);
    expect(order([task("a", 1, true), task("b", 2)])).toEqual(["b", "a"]);
  });
});

describe("automations", () => {
  it("read as sentences", () => {
    const w = chat(["Send me a briefing every weekday at 7", "Remind me every Sunday at 6 to plan the week", play("flight"), "Keep watching"]);
    expect(rules(w).map((r) => r.text).sort()).toEqual([
      "Every Sunday at 6 PM, remind me to plan the week",
      "Every Sunday at 8 PM, remind me to take the bins out",
      "Every weekday at 7 AM, send my briefing",
      "When SFO to JFK drops under $300, text me",
    ]);
    expect(rules(w).every((r) => r.on)).toBe(true);
  });

  it.each(suggestions(chat([])).map((s) => [s.text, s.key]))("“%s” sets one up and is then no longer suggested", (text, key) => {
    const w = chat([text]);
    expect(rules(w).some((r) => r.key === key && r.on)).toBe(true);
    expect(suggestions(w).some((s) => s.key === key)).toBe(false);
  });

  it.each([
    ["Send me a briefing every weekday at 7", "briefing"],
    ["Remind me every Sunday at 6 to plan the week", "r-plan-the-week"],
    ["Remind me every day at 9 to water the plants", "r-water-the-plants"],
    ["Watch my flight price", "fare"],
  ])("one that was switched off comes back by texting what it offers: %s", (text, key) => {
    const off = step(chat([text]), { t: "nudge", key });
    const rule = rules(off).find((r) => r.key === key)!;
    expect(rule.on).toBe(false);
    expect(rule.again).not.toMatch(/ Every/);
    const on = step(off, { t: "text", text: rule.again });
    expect(rules(on).filter((r) => r.on).map((r) => r.text)).toContain(rule.text);
  });
});

describe("where something came from", () => {
  it("is the text that was being answered", () => {
    const w = chat([play("dinner"), "Book it"]);
    const table = w.events.find((e) => e.key.startsWith("table-"))!;
    expect(askedFor(w.messages, table.messageId)).toBe("Book it");
    expect(askedFor(w.messages, event(w, "dentist")!.messageId)).toBeUndefined();
  });

  it("is dated the way people say it", () => {
    const { now } = chat([]);
    const DAY = 86_400_000;
    expect(sayLearned(now, now)).toBe("today at 9:41 AM");
    expect(sayLearned(now - DAY, now)).toBe("yesterday at 9:41 AM");
    expect(sayLearned(now - 3 * DAY, now)).toMatch(/^on \w+day$/);
    expect(sayLearned(now - 23 * DAY, now)).toMatch(/^on \w{3}, \w{3} \d+$/);
  });
});
