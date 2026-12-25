import { describe, expect, it } from "vitest";
import { knownFirstName } from "./first-name";

describe("knownFirstName", () => {
  it("takes the first word of a person's name", () => {
    for (const [name, first] of [
      ["Farah Siddiqui", "Farah"],
      ["Rogelio \"Roy\" Cantu", "Rogelio"],
      ["María Guadalupe de los Santos Hernández", "María"],
      ["Brent", "Brent"],
      ["Kim, claims adjuster", "Kim"],
      ["Kevin D.", "Kevin"],
    ]) {
      expect(knownFirstName(name)).toBe(first);
    }
  });

  it("does not greet a town, a carrier or a note", () => {
    for (const name of [
      "Scottsdale, AZ",
      "Plant City, FL",
      "Wireless Caller",
      "Unknown caller",
      "Wants a full repaint",
      "Purchasing office",
      "Jaylen's mother",
      "Website visitor",
      "",
    ]) {
      expect(knownFirstName(name)).toBeNull();
    }
  });
});
