import { describe, expect, it } from "vitest";
import { loadDemoFromDisk } from "../../../scripts/load-demo";
import type { Dataset } from "../types";
import { originOf } from "./provenance";
import { factsAbout } from "./quality";

const { dataset: demo, geometry } = loadDemoFromDisk();
const NOTHING: Pick<Dataset, "spending" | "businesses" | "vacancies"> = {
  spending: [],
  businesses: [],
  vacancies: [],
};

describe("facts about a dataset", () => {
  it("counts people, boundaries, categories and transit in the demo", () => {
    const facts = factsAbout(demo, geometry);
    expect(facts.neighborhoods).toEqual([
      expect.stringMatching(/^2,\d{3},\d{3} people in 1,\d{3},\d{3} households\.$/),
      "All have a drawn boundary.",
    ]);
    expect(facts.spending).toEqual([
      expect.stringMatching(/^The average household spends \$1\d,\d{3} a year in 7 categories\.$/),
      "Every neighborhood has a row.",
    ]);
    expect(facts.businesses).toEqual([
      expect.stringMatching(/^From \d+ in [a-z ]+ to 1,?\d+ in restaurants and coffee\.$/),
      expect.stringMatching(/^\d+ neighborhoods have no business in at least one category\.$/),
    ]);
    expect(facts.vacancies[0]).toMatch(
      /^A typical one has [\d,]+\ssq\sft at \$\d+(\.\d+)? a square foot and has been vacant \d+\sdays\.$/,
    );
    expect(facts.vacancies[1]).toMatch(/^\d+% are within 400\sm of a transit stop\.$/);
  });

  it("says what an empty table means instead of dividing by zero", () => {
    const facts = factsAbout({ ...demo, ...NOTHING }, {});
    expect(facts.spending).toEqual(["No rows, so every neighborhood gets a typical household budget."]);
    expect(facts.businesses).toEqual(["No rows, so all spending counts as leaving."]);
    expect(facts.vacancies).toEqual(["No rows, so there is no storefront to simulate."]);
  });

  it("points out circles and missing rows, and has a singular", () => {
    const [area] = demo.neighborhoods;
    const single = { ...area, population: 1, households: 0 };
    const shape = { ...geometry[area.id], origin: "derived" as const };
    const facts = factsAbout(
      { ...demo, neighborhoods: [single, demo.neighborhoods[1]], spending: [{ ...demo.spending[0], neighborhoodId: area.id }] },
      { ...geometry, [area.id]: shape },
    );
    expect(facts.neighborhoods[1]).toBe("1 is drawn as a circle, for lack of a boundary.");
    expect(facts.spending[1]).toBe("1 neighborhood without a row gets a typical budget.");
    expect(facts.spending[0]).toMatch(/^The average household spends \$\d/);
  });
});

describe("where a table comes from", () => {
  const imported: Dataset = {
    ...demo,
    ...NOTHING,
    source: {
      kind: "import",
      filename: "areas.csv and 1 more file",
      importedTables: ["neighborhoods", "businesses", "vacancies"],
      tableFiles: { neighborhoods: ["areas.csv"], vacancies: ["north.csv", "south.csv"] },
    },
  };

  it("is the demo until a file replaces it", () => {
    expect(originOf("businesses", demo)).toBe("Modeled demo data");
    expect(originOf("spending", imported)).toBe("Modeled demo data");
  });

  it("names the files, and tables that an import left empty", () => {
    expect(originOf("neighborhoods", imported)).toBe("areas.csv");
    expect(originOf("vacancies", imported)).toBe("north.csv and 1 more file");
    expect(originOf("businesses", imported)).toBe("Left empty by the import");
  });
});
