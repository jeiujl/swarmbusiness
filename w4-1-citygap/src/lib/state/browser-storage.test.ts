import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { UI_STORAGE_KEY } from "./storage-keys";
import { useUiStore } from "./ui-store";

const saved = new Map<string, string>();
const working = {
  getItem: (name: string) => saved.get(name) ?? null,
  setItem: (name: string, value: string) => void saved.set(name, value),
  removeItem: (name: string) => void saved.delete(name),
};

function leave(state: unknown, version = 1) {
  saved.set(UI_STORAGE_KEY, JSON.stringify({ state, version }));
}

describe("saved choices", () => {
  beforeEach(() => {
    saved.clear();
    useUiStore.setState(useUiStore.getInitialState(), true);
    vi.stubGlobal("localStorage", working);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("come back after a reload", async () => {
    useUiStore.getState().setTheme("night");
    useUiStore.getState().toggleShortlist("2950-dundas-st-w");
    const kept = saved.get(UI_STORAGE_KEY)!;
    useUiStore.setState(useUiStore.getInitialState(), true);
    saved.set(UI_STORAGE_KEY, kept);
    await useUiStore.persist.rehydrate();
    expect(useUiStore.getState()).toMatchObject({
      theme: "night",
      shortlist: ["2950-dundas-st-w"],
    });
  });

  it("fall back one by one when this version does not know them", async () => {
    leave({
      theme: "night",
      metric: "retired-measure",
      layers: { transit: false },
      visibleCategories: ["groceries", "casino"],
      shortlist: "2950-dundas-st-w",
      view: { u: 10, v: null, zoom: 2 },
      activeUse: "casino",
    });
    await useUiStore.persist.rehydrate();
    const { theme, metric, layers, visibleCategories, shortlist, view, activeUse } =
      useUiStore.getState();
    expect(theme).toBe("night");
    expect(metric).toBe("opportunity");
    expect(layers).toEqual({ businesses: false, vacancies: true, transit: false, contours: true });
    expect(visibleCategories).toHaveLength(7);
    expect({ shortlist, view, activeUse }).toEqual({ shortlist: [], view: null, activeUse: null });
  });

  it("keep what still fits from another version", async () => {
    leave({ theme: "night", metric: "retired-measure" }, 0);
    await useUiStore.persist.rehydrate();
    expect(useUiStore.getState()).toMatchObject({ theme: "night", metric: "opportunity" });
  });

  it("last until the page closes when the browser blocks or fills its storage", async () => {
    const refuse = () => {
      throw new Error("denied");
    };
    vi.stubGlobal("localStorage", { getItem: refuse, setItem: refuse, removeItem: refuse });
    await expect(useUiStore.persist.rehydrate()).resolves.not.toThrow();
    useUiStore.getState().setTheme("night");
    expect(useUiStore.getState().theme).toBe("night");
  });
});
