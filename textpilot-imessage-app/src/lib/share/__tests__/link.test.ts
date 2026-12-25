import { afterEach, describe, expect, it, vi } from "vitest";
import { MAX_TEXT } from "@/lib/sim/world";
import { simulate } from "@/lib/sim/simulate";
import type { Input } from "@/lib/sim/types";
import { publicLog } from "../clean";
import { decodeShared, encodeShared, LONGEST_LINK, type Shared } from "../link";
import { base, preset, STORIES, t } from "./stories";

const share = (inputs: Input[], more: Partial<Shared> = {}) => encodeShared({ base, theme: "light", code: "otter4729", inputs, ...more });

async function link(inputs: Input[], more?: Partial<Shared>) {
  const made = await share(inputs, more);
  if (!made.ok) throw new Error(made.why);
  return made.data;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("what a link carries", () => {
  it("brings back every kind of input exactly", async () => {
    const inputs: Input[] = [
      preset("dinner"),
      t("Dinner for four on Friday", { scenario: "dinner" }),
      t("Dinner for four on Friday", { scenario: "dinner", m: 12 }),
      { ...preset("flight"), m: 30 } as Input,
      t("Book it"),
      t("Remind me to stretch at 3", { m: 45 }),
      { t: "react", messageId: "m9", tapback: "laugh" },
      { t: "react", messageId: "m9", tapback: null },
      { t: "task", key: "passport" },
    ];
    expect((await decodeShared(await link(inputs)))!.inputs).toEqual(publicLog(base, inputs));
  });

  it("brings back the day, the colours and who sent it", async () => {
    const read = await decodeShared(await link(STORIES.dinner, { theme: "dark" }));
    expect(read).toMatchObject({ base, theme: "dark", code: "otter4729" });
    expect((await decodeShared(await link(STORIES.dinner, { code: null })))!.code).toBeNull();
  });

  it("stays short enough to paste anywhere", async () => {
    for (const [id, inputs] of Object.entries(STORIES)) expect((await link(inputs)).length, id).toBeLessThan(id === "long" ? 260 : 200);
  });

  it("is made of nothing an address would have to escape", async () => {
    for (const inputs of Object.values(STORIES)) expect(await link(inputs)).toMatch(/^1[\w-]+$/);
  });
});

describe("a link opened later", () => {
  const told = ({ base, inputs }: Pick<Shared, "base" | "inputs">) => simulate(base, inputs).messages;

  it("plays the same conversation tomorrow, next year, and on the other side of the world", async () => {
    const data = await link(STORIES.five);
    const today = told((await decodeShared(data))!);
    vi.useFakeTimers();
    for (const [when, zone] of [["2026-03-12T07:00:00Z", "Pacific/Auckland"], ["2027-06-01T23:30:00Z", "America/Los_Angeles"], ["2026-12-31T12:00:00Z", "Asia/Kolkata"]]) {
      vi.setSystemTime(new Date(when));
      vi.stubEnv("TZ", zone);
      expect(told((await decodeShared(data))!)).toEqual(today);
    }
    vi.unstubAllEnvs();
  });
});

describe("a conversation that can’t go in a link", () => {
  it("is too long, and says so rather than being cut", async () => {
    // Text that doesn't compress, as much as fits in one message.
    let seed = 7;
    const noise = () => Array.from({ length: MAX_TEXT }, () => ((seed = (seed * 48_271) % 2_147_483_647) % 36).toString(36)).join("");
    expect(await share([1, 2, 3, 4, 5, 6].map(() => t(noise())))).toEqual({ ok: false, why: "long" });
    expect(await share(Array.from({ length: 25 }, () => t("hi")))).toEqual({ ok: false, why: "long" });
  });

  it("was answered by a live model", async () => {
    const inputs: Input[] = [{ t: "text", text: "hi", answer: [{ do: "say", text: "Hello there." }] }];
    expect(await share(inputs)).toEqual({ ok: false, why: "model" });
  });

  it("is in a browser that can’t pack it", async () => {
    vi.stubGlobal("CompressionStream", undefined);
    expect(await share(STORIES.dinner)).toEqual({ ok: false, why: "browser" });
  });
});

describe("a link that can’t be trusted", () => {
  it("is refused when it comes from a version that doesn’t exist, or never did", async () => {
    const data = await link(STORIES.dinner);
    for (const version of ["0", "2", "9", "v", ""]) expect(await decodeShared(version + data.slice(1))).toBeNull();
  });

  it("is refused before it’s unpacked when it’s longer than any we’d make", async () => {
    const spy = vi.fn();
    vi.stubGlobal("DecompressionStream", spy);
    expect(await decodeShared(`1${"A".repeat(LONGEST_LINK * 2)}`)).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });

  it("is refused when a piece is missing, or something was stuck on the end", async () => {
    const data = await link(STORIES.receipt);
    expect(await decodeShared(data.slice(0, -6))).toBeNull();
    expect(await decodeShared(data.slice(0, 8) + data.slice(14))).toBeNull();
    for (const extra of ["?utm=1", "#top", ".", "%20", "<b>"]) expect(await decodeShared(data + extra)).toBeNull();
  });
});
