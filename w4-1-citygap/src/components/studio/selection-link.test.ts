import { describe, expect, it } from "vitest";
import { readSelection, writeSelection } from "./selection-link";

const NOTHING = { neighborhoodId: null, vacancyId: null, activeUse: null };

describe("readSelection", () => {
  it("reads a neighborhood, a storefront and a business type", () => {
    expect(readSelection("?n=the-junction")).toEqual({
      ...NOTHING,
      neighborhoodId: "the-junction",
    });
    expect(readSelection("?v=2950-dundas-st-w&use=gym")).toEqual({
      ...NOTHING,
      vacancyId: "2950-dundas-st-w",
      activeUse: "gym",
    });
  });

  it("ignores a business type that does not exist or has no storefront", () => {
    expect(readSelection("?v=a&use=casino")?.activeUse).toBeNull();
    expect(readSelection("?n=a&use=gym")?.activeUse).toBeNull();
  });

  it("returns null when the link names nothing", () => {
    expect(readSelection("")).toBeNull();
    expect(readSelection("?use=gym&n=")).toBeNull();
  });
});

describe("writeSelection", () => {
  it("writes the shortest link that opens the selection again", () => {
    const selection = { neighborhoodId: "b", vacancyId: "a", activeUse: "gym" as const };
    expect(writeSelection("", selection)).toBe("?v=a&use=gym");
    expect(writeSelection("", { ...selection, vacancyId: null })).toBe("?n=b");
  });

  it("keeps parameters it does not know and clears its own", () => {
    expect(writeSelection("?pitch=1&v=a&use=gym", NOTHING)).toBe("?pitch=1");
    expect(writeSelection("?n=b", NOTHING)).toBe("");
  });
});
