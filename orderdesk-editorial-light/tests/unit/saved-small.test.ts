import { afterEach, describe, expect, it, vi } from "vitest";

/** The smaller things a browser keeps, read back when they are damaged. */

function openWith(kept: Record<string, string>) {
  const held = new Map(Object.entries(kept));
  const box = {
    getItem: (key: string) => held.get(key) ?? null,
    setItem: (key: string, text: string) => void held.set(key, text),
    removeItem: (key: string) => void held.delete(key),
  };
  vi.stubGlobal("window", { localStorage: box, sessionStorage: box, addEventListener: () => {} });
  vi.stubGlobal("localStorage", box);
  vi.stubGlobal("document", { addEventListener: () => {} });
  vi.resetModules();
}
afterEach(() => vi.unstubAllGlobals());

const BROKEN = ["{oops", '{"state":null,"version":1}', "null", '{"state":7,"version":1}'];

describe("the calculator", () => {
  it.each(BROKEN)("starts fresh from %s", async (text) => {
    openWith({ "orderdesk-pro-roi": text });
    const { isFilledIn, takeSnapshot } = await import("@/components/roi/roi-state");
    expect(isFilledIn()).toBe(false);
    expect(takeSnapshot().start).toBe("regional");
  });

  it("keeps the numbers it can use", async () => {
    const state = { start: "palace", edits: { requestsPerDay: 60, winRate: "x", made: 4, monthlyPrice: null }, company: 9, hoursToday: 3 };
    openWith({ "orderdesk-pro-roi": JSON.stringify({ state, version: 1 }) });
    const { takeSnapshot } = await import("@/components/roi/roi-state");
    expect(takeSnapshot()).toEqual({ start: "regional", edits: { requestsPerDay: 60, monthlyPrice: null }, company: "", hoursToday: 3 });
  });
});

describe("layouts of the ERP file", () => {
  it.each([...BROKEN, '{"state":{"saved":null,"drafts":null},"version":1}', '{"state":{"saved":[{"id":"a","label":"b","columns":[null]}],"drafts":{"a":null}},"version":1}'])(
    "starts fresh from %s",
    async (text) => {
      openWith({ "orderdesk-erp-layouts": text });
      const { erpLayout, useErpLayouts } = await import("@/lib/export/layouts");
      expect(useErpLayouts.getState()).toMatchObject({ saved: [], drafts: {} });
      expect(erpLayout().columns.length).toBeGreaterThan(0);
    },
  );
});

describe("a pitch and what the presenter said", () => {
  it.each([...BROKEN, '{"state":{"phase":"on","track":"gone","stepId":4},"version":1}'])("is off with %s", async (text) => {
    openWith({ "orderdesk-pro-pitch": text, "orderdesk-pro-presenter": text });
    const { useOwn, usePitch } = await import("@/components/pitch/pitch-state");
    expect(usePitch.getState()).toMatchObject({ phase: "off", stepId: null });
    expect(useOwn.getState().heard).toBe("");
  });
});
