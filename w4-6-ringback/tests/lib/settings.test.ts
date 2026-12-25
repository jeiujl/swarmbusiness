import { describe, expect, it } from "vitest";
import { defaultSettings } from "@/data/settings";
import { SHOPS } from "@/data/shops";
import { sanitizeSettings, SETTINGS_LIMITS } from "@/lib/settings";
import {
  ESCALATION_TRIGGERS,
  HOLIDAY_CALENDARS,
  type IntakeQuestion,
  type Shop,
  type ShopSettings,
  type WeekHours,
} from "@/lib/types";

const defaults = defaultSettings(SHOPS[0] as Shop);
const factoryQuestion = (id: string) =>
  defaults.intakeQuestions.find((question) => question.id === id) as IntakeQuestion;

const OWN_QUESTION: IntakeQuestion = {
  id: "custom-1",
  label: "Parking",
  text: "Is there somewhere to park a truck?",
  enabled: true,
  custom: true,
  demoReply: "driveway is free",
};

/** Settings after an owner has been through every screen: nothing is left as it came. */
const OWNER: ShopSettings = {
  hours: defaults.hours.map((_, day) => ({
    open: day !== 1,
    from: "07:15",
    to: "16:45",
  })) as WeekHours,
  holidays: null,
  greetings: {
    afterHours: "{shop}. We open at {opens}. What’s going on?",
    onJob: "{shop}. {owner} is under a sink. What’s going on?",
  },
  intakeQuestions: [
    OWN_QUESTION,
    factoryQuestion("address"),
    { ...factoryQuestion("photo"), enabled: false },
    { ...factoryQuestion("shutoff"), label: "Water off", text: "Is the water off yet?" },
    factoryQuestion("access"),
    factoryQuestion("drains"),
    factoryQuestion("tank"),
    factoryQuestion("fixture"),
  ],
  emergencyKeywords: ["burst", "no water"],
  escalation: {
    ownerName: "Sal",
    ownerNumber: "905-•••-••31",
    rules: {
      emergency: false,
      angry_caller: false,
      asks_for_person: false,
      high_value: false,
      no_reply: true,
    },
    highValueThreshold: 900,
    noReplyMinutes: 45,
  },
  serviceAreas: ["Leslieville", "The Beaches"],
  jobValues: Object.fromEntries(
    Object.entries(defaults.jobValues).map(([issue, value]) => [issue, value + 35]),
  ),
};

type Tree = Record<string, unknown>;

/** A copy with one value swapped. Paths read like "hours.1.from". */
function swap(settings: ShopSettings, path: string, value: unknown): unknown {
  const copy = structuredClone(settings) as unknown as Tree;
  const keys = path.split(".");
  const last = keys.pop() ?? "";
  const parent = keys.reduce((node, key) => node[key] as Tree, copy);
  parent[last] = value;
  return copy;
}

const valueAt = (settings: ShopSettings, path: string) =>
  path.split(".").reduce<unknown>((node, key) => (node as Tree)[key], settings);

function freeze<Value>(value: Value): Value {
  if (typeof value === "object" && value !== null) Object.values(value).forEach(freeze);
  return Object.freeze(value);
}

describe("settings that are fine", () => {
  it("keeps every change an owner can make", () => {
    for (const key of Object.keys(defaults) as (keyof ShopSettings)[]) {
      expect(OWNER[key], key).not.toEqual(defaults[key]);
    }
    expect(sanitizeSettings(OWNER, defaults)).toEqual(OWNER);
    expect(sanitizeSettings(JSON.parse(JSON.stringify(OWNER)), defaults)).toEqual(OWNER);
  });

  it.each(SHOPS)("leaves the factory settings of $shortName alone", (shop) => {
    expect(sanitizeSettings(defaultSettings(shop), defaultSettings(shop))).toEqual(
      defaultSettings(shop),
    );
  });

  it("accepts everything right up to the limits", () => {
    const words = (count: number, length: number) =>
      Array.from({ length: count }, (_, index) => `${index}`.padEnd(length, "x"));
    const full: ShopSettings = {
      ...OWNER,
      greetings: {
        afterHours: "a".repeat(SETTINGS_LIMITS.greeting),
        onJob: "b".repeat(SETTINGS_LIMITS.greeting),
      },
      intakeQuestions: [
        ...defaults.intakeQuestions,
        ...Array.from({ length: SETTINGS_LIMITS.customQuestions }, (_, index) => ({
          id: `custom-${index}`,
          label: "l".repeat(SETTINGS_LIMITS.questionLabel),
          text: "t".repeat(SETTINGS_LIMITS.questionText),
          enabled: true,
          custom: true,
          demoReply: "r".repeat(SETTINGS_LIMITS.demoReply),
        })),
      ],
      emergencyKeywords: words(SETTINGS_LIMITS.keywords, SETTINGS_LIMITS.keyword),
      serviceAreas: words(SETTINGS_LIMITS.serviceAreas, SETTINGS_LIMITS.serviceArea),
      escalation: {
        ...OWNER.escalation,
        ownerName: "n".repeat(SETTINGS_LIMITS.ownerName),
        ownerNumber: "1".repeat(SETTINGS_LIMITS.ownerNumber),
        highValueThreshold: SETTINGS_LIMITS.jobValue,
        noReplyMinutes: SETTINGS_LIMITS.maxNoReplyMinutes,
      },
      jobValues: { ...OWNER.jobValues, burst_pipe: SETTINGS_LIMITS.jobValue, toilet: 0 },
    };
    expect(sanitizeSettings(full, defaults)).toEqual(full);
  });
});

describe("one damaged field", () => {
  it.each<[path: string, damage: unknown[]]>([
    ["hours", [null, "Monday", { 0: "open" }]],
    ["hours.2", [null, "09:00-17:00", []]],
    ["hours.2.open", ["yes", 1, null]],
    ["hours.2.from", ["24:00", "7:15", "07:60", 7, null]],
    ["hours.2.to", ["25:00", "5 PM", "", {}]],
    ["greetings", [null, "Hello", ["Hello", "Hello"]]],
    ["greetings.afterHours", ["", "   ", 12, "a".repeat(SETTINGS_LIMITS.greeting + 1)]],
    ["greetings.onJob", [null, false, {}]],
    ["emergencyKeywords", [null, "burst", { 0: "burst" }, [1, null, {}], ["  "]]],
    ["serviceAreas", [undefined, "Leslieville", [[]], ["a".repeat(61)]]],
    ["escalation", [null, "Sal", []]],
    ["escalation.ownerName", ["", " ", 5, null, "n".repeat(SETTINGS_LIMITS.ownerName + 1)]],
    ["escalation.ownerNumber", ["ask Sal", "---", "", 4165550142, "1".repeat(25)]],
    ["escalation.rules", [null, "all", []]],
    ["escalation.rules.no_reply", ["true", 1, null]],
    ["escalation.highValueThreshold", [-1, NaN, Infinity, "900", null, 1_000_001]],
    ["escalation.noReplyMinutes", [0, -5, 1441, "45", null]],
    ["jobValues", [null, 5, [650]]],
    ["jobValues.burst_pipe", [-650, "650", NaN, null, 1e9]],
  ])("puts back %s and nothing else", (path, damage) => {
    const expected = swap(OWNER, path, valueAt(defaults, path));
    for (const value of damage) {
      expect(sanitizeSettings(swap(OWNER, path, value), defaults), String(value)).toEqual(expected);
    }
  });

  it("fills in what an older version never saved", () => {
    for (const key of Object.keys(OWNER) as (keyof ShopSettings)[]) {
      const older: Partial<ShopSettings> = structuredClone(OWNER);
      delete older[key];
      expect(sanitizeSettings(older, defaults), key).toEqual({ ...OWNER, [key]: defaults[key] });
    }
  });

  it("does not leave a half-restored day closing before it opens", () => {
    const evenings = swap(OWNER, "hours.2", { open: false, from: "19:00", to: "late" });
    const day = sanitizeSettings(evenings, defaults).hours[2];
    expect(day).toEqual({ ...defaults.hours[2], open: false });
  });

  it("lets an owner keep hours that never open", () => {
    const backwards = { open: true, from: "17:00", to: "09:00" };
    const settings = sanitizeSettings(swap(OWNER, "hours.2", backwards), defaults);
    expect(settings.hours[2]).toEqual(backwards);
  });
});

describe("public holidays", () => {
  const clean = (holidays: unknown) => sanitizeSettings({ ...OWNER, holidays }, defaults).holidays;

  it("keep an owner who works through them", () => {
    expect(clean(null)).toBeNull();
    expect(clean("BC")).toBe("BC");
  });

  it("go back to the shop’s own when the calendar is not one we know", () => {
    for (const junk of ["", "on", "QC", 1, true, [], {}, undefined]) {
      expect(clean(junk)).toBe(defaults.holidays);
    }
  });
});

describe("intake questions", () => {
  const clean = (questions: unknown) =>
    sanitizeSettings({ ...OWNER, intakeQuestions: questions }, defaults).intakeQuestions;
  const ids = (questions: readonly IntakeQuestion[]) => questions.map(({ id }) => id);

  it("keeps the owner’s order and puts back built-in questions that went missing", () => {
    const kept = clean([factoryQuestion("access"), OWN_QUESTION, factoryQuestion("address")]);
    expect(ids(kept)).toEqual([
      "access",
      "custom-1",
      "address",
      "shutoff",
      "drains",
      "tank",
      "fixture",
      "photo",
    ]);
  });

  it("never lets the address question be switched off", () => {
    const off = defaults.intakeQuestions.map((question) => ({ ...question, enabled: false }));
    const kept = clean(off);
    expect(kept.filter(({ enabled }) => enabled).map(({ id }) => id)).toEqual(["address"]);
  });

  it("repairs a question field by field", () => {
    const [photo] = clean([
      { id: "photo", label: 7, text: " ", enabled: "no", custom: true, demoReply: null },
    ]);
    expect(photo).toEqual(factoryQuestion("photo"));
    const [own] = clean([{ id: "custom-9", text: " Any pets? ", custom: true }]);
    expect(own).toEqual({
      id: "custom-9",
      label: "Question",
      text: "Any pets?",
      enabled: true,
      custom: true,
      demoReply: "",
    });
  });

  it("drops what cannot be asked", () => {
    const kept = clean([
      null,
      "Any pets?",
      { text: "No id", custom: true },
      { id: "custom-2", custom: true },
      { id: "storeys", text: "How many storeys is the house?", custom: false },
      { ...OWN_QUESTION, text: "The first one wins." },
      { ...OWN_QUESTION, text: "The second does not." },
    ]);
    expect(ids(kept)).toEqual(["custom-1", ...ids(defaults.intakeQuestions)]);
    expect(kept[0]?.text).toBe("The first one wins.");
  });

  it("stops at the limit without losing built-in questions", () => {
    const many = Array.from({ length: 500 }, (_, index) => ({ ...OWN_QUESTION, id: `q${index}` }));
    const kept = clean([...many, ...defaults.intakeQuestions]);
    expect(kept.filter(({ custom }) => custom)).toHaveLength(SETTINGS_LIMITS.customQuestions);
    expect(kept.slice(SETTINGS_LIMITS.customQuestions)).toEqual(defaults.intakeQuestions);
  });
});

describe("lists", () => {
  const clean = (list: unknown) =>
    sanitizeSettings({ ...OWNER, emergencyKeywords: list }, defaults).emergencyKeywords;

  it("tidies entries and drops repeats", () => {
    expect(clean(["  no   heat ", "No Heat", 5, "", "gas"])).toEqual(["no heat", "gas"]);
  });

  it("knows an emptied list from a broken one", () => {
    expect(clean([])).toEqual([]);
    expect(clean([null, {}])).toEqual(defaults.emergencyKeywords);
  });

  it("stops at the limit", () => {
    const many = Array.from({ length: 5000 }, (_, index) => `word ${index}`);
    expect(clean(many)).toEqual(many.slice(0, SETTINGS_LIMITS.keywords));
  });
});

describe("hostile input", () => {
  const throwing = (): never => {
    throw new Error("not today");
  };
  const loop: Tree = {};
  loop.self = loop;
  const revoked = Proxy.revocable({}, {});
  revoked.revoke();
  const trap = new Proxy({}, { get: throwing, ownKeys: throwing });

  it.each<[name: string, value: unknown]>([
    ["undefined", undefined],
    ["null", null],
    ["a number", 42],
    ["text", "settings"],
    ["a list", [OWNER]],
    ["an empty object", {}],
    ["a function", throwing],
    ["a symbol", Symbol("settings")],
    ["a date", new Date(Number.NaN)],
    ["a revoked proxy", revoked.proxy],
    ["a proxy that always throws", trap],
    ["a loop in every part", Object.fromEntries(Object.keys(OWNER).map((key) => [key, loop]))],
  ])("gives factory settings for %s", (_, value) => {
    expect(sanitizeSettings(value, defaults)).toEqual(defaults);
  });

  it.each<[name: string, value: unknown]>([
    ["loops", loop],
    ["holds a BigInt", [10n]],
    ["refuses to be saved", { toJSON: throwing }],
    ["throws when it is read", trap],
    ["throws further in", [trap]],
  ])("keeps the other parts when one %s", (_, value) => {
    for (const key of Object.keys(OWNER) as (keyof ShopSettings)[]) {
      const settings = sanitizeSettings({ ...OWNER, [key]: value }, defaults);
      expect(settings, key).toEqual({ ...OWNER, [key]: defaults[key] });
    }
  });

  it("keeps the other parts when reading one throws", () => {
    const trapped = Object.defineProperty({ ...OWNER }, "hours", { get: throwing });
    expect(sanitizeSettings(trapped, defaults)).toEqual({ ...OWNER, hours: defaults.hours });
  });

  it("does not take new keys, least of all from a prototype", () => {
    const text = JSON.stringify({ ...OWNER, theme: "dark" }).replace(
      '"jobValues":{',
      '"__proto__":{"admin":true},"jobValues":{"__proto__":{"admin":true},"roof_leak":1,',
    );
    const settings = sanitizeSettings(JSON.parse(text), defaults);
    expect(settings).toEqual(OWNER);
    expect(Object.keys(settings).toSorted()).toEqual(Object.keys(defaults).toSorted());
    expect(({} as Tree).admin).toBeUndefined();
  });
});

describe("the copy that comes back", () => {
  it("shares nothing with the input or the factory", () => {
    const input = freeze(structuredClone(OWNER));
    const factory = freeze(structuredClone(defaults));
    const scribble = (settings: ShopSettings) => {
      settings.hours[1].open = !settings.hours[1].open;
      settings.greetings.onJob = "changed";
      for (const question of settings.intakeQuestions) question.enabled = false;
      settings.emergencyKeywords.push("changed");
      settings.serviceAreas.push("changed");
      settings.escalation.rules.emergency = false;
      settings.jobValues.burst_pipe = 1;
    };
    // Frozen objects throw when they are written to, so sharing one would fail here.
    expect(() => scribble(sanitizeSettings(input, factory))).not.toThrow();
    expect(() => scribble(sanitizeSettings(undefined, factory))).not.toThrow();
  });
});

/* ------------------------------------------------------------------ */
/* Thousands of damaged copies                                         */
/* ------------------------------------------------------------------ */

/** Seeded, so a failure can be run again. */
function dice(seed: number) {
  let state = seed;
  return (sides: number) => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return Math.floor((state / 2 ** 32) * sides);
  };
}

const JUNK: readonly unknown[] = [
  undefined,
  null,
  true,
  false,
  0,
  -1,
  1.5,
  1e21,
  Number.NaN,
  Number.POSITIVE_INFINITY,
  "",
  "   ",
  "09:00",
  "31:99",
  "address",
  "a".repeat(5000),
  "\u0000\u202e",
  [],
  [[]],
  [null, 1, "x"],
  {},
  { id: "address", enabled: false },
  { length: 3 },
  new Date(0),
  new Map([["a", 1]]),
  () => "x",
  Symbol("x"),
  10n,
];

function pathsIn(value: unknown, prefix = ""): string[] {
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, child]) => [
    `${prefix}${key}`,
    ...pathsIn(child, `${prefix}${key}.`),
  ]);
}

const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;
const isLine = (value: unknown, most: number) =>
  typeof value === "string" && value.length <= most && value === value.trim() && value !== "";

function problemsWith(settings: ShopSettings): string[] {
  const { hours, holidays, greetings, intakeQuestions, escalation, jobValues } = settings;
  const isAmount = (value: number, most: number = SETTINGS_LIMITS.jobValue) =>
    Number.isFinite(value) && value >= 0 && value <= most;
  const askedIds = intakeQuestions.map(({ id }) => id);
  const checks: Record<string, boolean> = {
    keys: Object.keys(settings).toSorted().join() === Object.keys(defaults).toSorted().join(),
    week: hours.length === 7,
    holidays: holidays === null || HOLIDAY_CALENDARS.includes(holidays),
    days: hours.every(
      (day) => typeof day.open === "boolean" && CLOCK.test(day.from) && CLOCK.test(day.to),
    ),
    greetings: [greetings.afterHours, greetings.onJob].every((text) =>
      isLine(text, SETTINGS_LIMITS.greeting),
    ),
    questions: intakeQuestions.every(
      (question) =>
        isLine(question.id, SETTINGS_LIMITS.questionLabel) &&
        isLine(question.label, SETTINGS_LIMITS.questionLabel) &&
        isLine(question.text, SETTINGS_LIMITS.questionText) &&
        typeof question.enabled === "boolean" &&
        typeof question.demoReply === "string" &&
        question.custom === !defaults.intakeQuestions.some(({ id }) => id === question.id),
    ),
    questionIds: new Set(askedIds).size === askedIds.length,
    builtIn: defaults.intakeQuestions.every(({ id }) => askedIds.includes(id)),
    address: intakeQuestions.some(({ id, enabled }) => id === "address" && enabled),
    lists: [settings.emergencyKeywords, settings.serviceAreas].every(
      (list) =>
        Array.isArray(list) &&
        list.every((entry) => isLine(entry, 60)) &&
        new Set(list.map((entry) => entry.toLowerCase())).size === list.length,
    ),
    owner: isLine(escalation.ownerName, 60) && /\d/.test(escalation.ownerNumber),
    rules:
      Object.keys(escalation.rules).toSorted().join() ===
        [...ESCALATION_TRIGGERS].toSorted().join() &&
      Object.values(escalation.rules).every((rule) => typeof rule === "boolean"),
    amounts:
      isAmount(escalation.highValueThreshold) &&
      isAmount(escalation.noReplyMinutes, SETTINGS_LIMITS.maxNoReplyMinutes) &&
      escalation.noReplyMinutes >= SETTINGS_LIMITS.minNoReplyMinutes,
    prices:
      Object.keys(jobValues).join() === Object.keys(defaults.jobValues).join() &&
      Object.values(jobValues).every((value) => isAmount(value)),
  };
  return Object.keys(checks).filter((name) => !checks[name]);
}

it("copes with any mix of damage", () => {
  const roll = dice(20261225);
  const paths = pathsIn(OWNER);
  expect(problemsWith(OWNER)).toEqual([]);

  for (let round = 0; round < 4000; round += 1) {
    const copy = structuredClone(OWNER) as unknown as Tree;
    const hit = new Set<string>();
    const done: string[] = [];
    for (let blow = 0; blow <= roll(6); blow += 1) {
      const path = paths[roll(paths.length)] ?? "";
      const junk = roll(JUNK.length);
      const keys = path.split(".");
      const last = keys.pop() ?? "";
      let parent: unknown = copy;
      for (const key of keys) parent = (parent as Tree | null | undefined)?.[key];
      // An earlier blow may have taken this branch off already.
      if (typeof parent !== "object" || parent === null) continue;
      (parent as Tree)[last] = JUNK[junk];
      hit.add(path.split(".")[0] ?? "");
      done.push(`${path} = JUNK[${junk}]`);
    }

    const context = `round ${round}: ${done.join(", ")}`;
    const settings = sanitizeSettings(copy, defaults);
    expect(problemsWith(settings), context).toEqual([]);
    for (const key of Object.keys(OWNER) as (keyof ShopSettings)[]) {
      if (!hit.has(key)) expect(settings[key], context).toEqual(OWNER[key]);
    }
    // What was repaired once is left alone from then on.
    const again = sanitizeSettings(JSON.parse(JSON.stringify(settings)), defaults);
    expect(JSON.stringify(again), context).toBe(JSON.stringify(settings));
  }
});
