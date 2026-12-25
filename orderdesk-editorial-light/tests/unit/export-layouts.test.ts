import { beforeEach, describe, expect, it, vi } from "vitest";
import { ERP_LAYOUTS, type ErpLayout } from "@/lib/export/erp";
import { sameLayout } from "@/lib/export/erp-edit";

/** ERP layouts people made themselves: that a browser keeps them, and what it does with ones it cannot read. */

const KEY = "orderdesk-erp-layouts";

const kept = new Map<string, string>();
vi.stubGlobal("window", {
  localStorage: {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  },
});

/** The store reads the browser's storage when it is made, so each test makes its own. */
async function open(stored?: unknown) {
  vi.resetModules();
  if (stored !== undefined) kept.set(KEY, JSON.stringify({ state: stored, version: 1 }));
  return import("@/lib/export/layouts");
}

const inStorage = () => JSON.parse(kept.get(KEY)!).state;

const [FIRST, OTHER] = ERP_LAYOUTS;
const OWN: ErpLayout = { ...FIRST, id: "own-1", label: "Night import", columns: FIRST.columns.slice(0, 4) };

beforeEach(() => kept.clear());

describe("ERP layouts in this browser", () => {
  it("start with the first one OrderDesk came with", async () => {
    const { erpLayout } = await open();
    expect(erpLayout().id).toBe(FIRST.id);
    expect(erpLayout(OTHER.id).id).toBe(OTHER.id);
    expect(erpLayout("nobody knows").id).toBe(FIRST.id);
  });

  it("are kept, and the one saved last is the one in use", async () => {
    const first = await open();
    first.useErpLayouts.getState().save(OWN);
    expect(first.erpLayout()).toEqual(OWN);

    const later = await open();
    expect(later.useErpLayouts.getState().saved).toEqual([OWN]);
    expect(later.erpLayout()).toEqual(OWN);
  });

  it("are changed in place, and never saved twice", async () => {
    const { useErpLayouts } = await open();
    const { save } = useErpLayouts.getState();
    save(OWN);
    save({ ...OWN, id: "own-2", label: "Second" });
    save({ ...OWN, delimiter: "|" });
    expect(useErpLayouts.getState().saved.map(({ label, delimiter }) => [label, delimiter])).toEqual([
      ["Night import", "|"],
      ["Second", OWN.delimiter],
    ]);
  });

  it("keep changes nobody has saved until they are saved or dropped", async () => {
    const { useErpLayouts } = await open();
    const changed = { ...FIRST, header: !FIRST.header };
    useErpLayouts.getState().draft(changed);
    useErpLayouts.getState().draft(OWN);
    expect((await open()).useErpLayouts.getState().drafts).toEqual({ [FIRST.id]: changed, [OWN.id]: OWN });

    const { useErpLayouts: layouts } = await open();
    layouts.getState().save(OWN);
    expect(Object.keys(layouts.getState().drafts)).toEqual([FIRST.id]);
    layouts.getState().discard(FIRST.id);
    expect(inStorage().drafts).toEqual({});
  });

  it("fall back to the first one when the one in use is deleted, and only then", async () => {
    const { useErpLayouts, erpLayout } = await open();
    const { save, use, remove, draft } = useErpLayouts.getState();
    save(OWN);
    draft(OWN);
    use(OTHER.id);
    remove(OWN.id);
    expect(erpLayout().id).toBe(OTHER.id);
    expect(useErpLayouts.getState()).toMatchObject({ saved: [], drafts: {} });

    save(OWN);
    remove(OWN.id);
    expect(erpLayout().id).toBe(FIRST.id);
  });

  it("are left out when an older version wrote something else", async () => {
    const broken = { ...OWN, id: "old", columns: [{ header: "Colour", field: "colour" }] };
    const { useErpLayouts, erpLayout } = await open({ saved: [broken, OWN, null], lastUsed: "old", drafts: { old: broken } });
    expect(useErpLayouts.getState().saved).toEqual([OWN]);
    expect(useErpLayouts.getState().drafts).toEqual({});
    expect(erpLayout().id).toBe(FIRST.id);
  });

  it("are gone when the demo starts over", async () => {
    const { useErpLayouts, forgetLayouts, erpLayout } = await open();
    useErpLayouts.getState().save(OWN);
    useErpLayouts.getState().draft({ ...FIRST, header: false });
    forgetLayouts();
    expect(erpLayout().id).toBe(FIRST.id);
    expect(inStorage()).toEqual({ saved: [], lastUsed: FIRST.id, drafts: {} });
  });
});

describe("a layout", () => {
  it("is the same again once a change has been undone", () => {
    const renamed = { ...FIRST, columns: FIRST.columns.map((column, i) => (i === 0 ? { ...column, header: "Cust" } : column)) };
    expect(sameLayout(FIRST, renamed)).toBe(false);
    const undone = { ...renamed, columns: renamed.columns.map((column, i) => (i === 0 ? { ...column, header: FIRST.columns[0].header } : column)) };
    expect(sameLayout(FIRST, undone)).toBe(true);
  });
});
