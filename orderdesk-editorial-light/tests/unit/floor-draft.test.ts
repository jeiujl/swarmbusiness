import { beforeEach, describe, expect, it } from "vitest";
import {
  forgetFloorDraft,
  keepFloor,
  lookAt,
  settleFloor,
  tryFloors,
  typeFloor,
  undoFloor,
  useFloorDraft,
} from "@/components/catalog/rules/draft";
import { DEFAULT_MARGIN_RULES as DEFAULTS } from "@/data/margin-rules";

const state = () => useFloorDraft.getState();

/** Goes to a floor, types over it and leaves it, like someone at a keyboard. */
function type(category: "breakers" | "wire", tier: "contract" | "counter", ...texts: string[]) {
  lookAt(category, tier);
  for (const text of texts) typeFloor(`${category}.${tier}`, text);
  settleFloor(category, tier, DEFAULTS);
}

describe("floors someone is trying out", () => {
  beforeEach(forgetFloorDraft);

  it("undoes a floor at a time, not a key at a time", () => {
    type("breakers", "contract", "2", "22");
    type("wire", "contract", "1", "13");
    expect(state().draft).toEqual({ "breakers.contract": "22%", "wire.contract": "13%" });
    undoFloor();
    expect(state().draft).toEqual({ "breakers.contract": "22%" });
    undoFloor();
    expect(state().draft).toEqual({});
    undoFloor(); // nothing left, nothing happens
    expect(state().draft).toEqual({});
  });

  it("goes to the floor it undoes, so there is something to see", () => {
    type("breakers", "contract", "22");
    lookAt("wire", "counter");
    undoFloor();
    expect(state()).toMatchObject({ category: "breakers", tier: "contract" });
  });

  it("forgets a floor typed back to what it was, and keeps one it cannot read", () => {
    type("breakers", "contract", "19.0");
    expect(state().draft).toEqual({});
    type("breakers", "contract", "95");
    expect(state().draft).toEqual({ "breakers.contract": "95" });
    keepFloor("breakers.contract");
    expect(state().draft).toEqual({});
  });

  it("takes a whole set back in one step", () => {
    type("breakers", "contract", "22");
    tryFloors({ "wire.counter": "18%", "wire.contract": "11%" });
    expect(Object.keys(state().draft)).toHaveLength(2);
    undoFloor();
    expect(state().draft).toEqual({ "breakers.contract": "22%" });
  });

  it("keeps showing the same category after everything is discarded", () => {
    type("wire", "counter", "20");
    forgetFloorDraft();
    expect(state()).toMatchObject({ draft: {}, past: [], category: "wire", tier: "counter" });
  });
});
