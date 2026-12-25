import { describe, expect, it } from "vitest";
import type { Lead } from "@/lib/types";
import { searchCommands, searchContacts, splitMatches } from "./search";

const lead = (patch: Partial<Lead>): Lead =>
  ({
    id: patch.name,
    name: "Someone",
    phone: "(214) 555-0100",
    city: "Plano",
    need: "Shingles missing after the storm",
    lastActivityAt: 0,
    ...patch,
  }) as Lead;

const people = [
  lead({
    name: "Dana Whitlock",
    phone: "(214) 555-0134",
    city: "Frisco",
    need: "Leak over kitchen",
  }),
  lead({ name: "Marcus Dane", phone: "(469) 555-0171", company: "Dane Properties LLC" }),
  lead({ name: "José Núñez", phone: "(972) 555-0142", need: "AC not cooling" }),
  lead({
    name: "Priya Raman",
    phone: "(214) 555-0188",
    need: "Quote for a full tear-off in Dana Point style",
  }),
];

const names = (query: string) => searchContacts(people, query).map(({ item }) => item.name);

describe("searchContacts", () => {
  it("puts a first name above a surname above a mention", () => {
    expect(names("dan")).toEqual(["Dana Whitlock", "Marcus Dane", "Priya Raman"]);
  });

  it("finds a surname and a company", () => {
    expect(names("whit")).toEqual(["Dana Whitlock"]);
    expect(names("properties")).toEqual(["Marcus Dane"]);
  });

  it("finds a phone number however it is typed", () => {
    for (const typed of ["0134", "555-0134", "(214) 555-0134", "2145550134", "214 555 0134"]) {
      expect(names(typed)[0], typed).toBe("Dana Whitlock");
    }
    expect(searchContacts(people, "0134")[0].field).toBe("phone");
  });

  it("does not take a number inside words for a phone number", () => {
    expect(names("3-tab")).toEqual([]);
    expect(names("55")).toEqual([]);
  });

  it("wants every word to fit, in any field", () => {
    expect(names("dana kitchen")).toEqual(["Dana Whitlock"]);
    expect(names("dana 0134")).toEqual(["Dana Whitlock"]);
    expect(names("dana 0188")).toEqual(["Priya Raman"]);
    expect(names("dana zebra")).toEqual([]);
  });

  it("says which field fitted", () => {
    const fieldFor = (query: string) => searchContacts(people, query)[0].field;
    expect(fieldFor("frisco")).toBe("city");
    expect(fieldFor("cooling")).toBe("need");
    expect(fieldFor("dana frisco")).toBe("name");
  });

  it("ignores accents and forgives a dropped letter", () => {
    expect(names("nunez")).toEqual(["José Núñez"]);
    expect(names("jose")).toEqual(["José Núñez"]);
    expect(names("whitlok")).toEqual(["Dana Whitlock"]);
  });

  it("breaks a tie by who was active last", () => {
    const twins = [
      lead({ id: "old", name: "Ann Lee", lastActivityAt: 1 }),
      lead({ id: "new", name: "Ann Lee", lastActivityAt: 2 }),
    ];
    expect(searchContacts(twins, "ann").map(({ item }) => item.id)).toEqual(["new", "old"]);
  });

  it("returns nothing for an empty query", () => {
    expect(names("  ")).toEqual([]);
  });
});

describe("searchCommands", () => {
  const commands = [
    { title: "Overview", group: "Go to" },
    { title: "Pipeline", group: "Go to", keywords: ["board", "deals"] },
    { title: "Simulate missed call", group: "Simulate" },
    { title: "Simulate web lead", group: "Simulate" },
    { title: "Export the workspace", group: "Workspace", keywords: ["download", "backup"] },
  ];
  const titles = (query: string) => searchCommands(commands, query).map(({ item }) => item.title);

  it("finds by title, keyword and group", () => {
    expect(titles("pipe")).toEqual(["Pipeline"]);
    expect(titles("board")).toEqual(["Pipeline"]);
    expect(titles("go to over")).toEqual(["Overview"]);
  });

  it("keeps the given order when two fit equally", () => {
    expect(titles("simulate")).toEqual(["Simulate missed call", "Simulate web lead"]);
  });

  it("forgives a dropped letter in a title", () => {
    expect(titles("pipline")).toEqual(["Pipeline"]);
  });
});

describe("splitMatches", () => {
  it("marks each word that fitted", () => {
    expect(splitMatches("Leak over kitchen", "over leak")).toEqual([
      "",
      "Leak",
      " ",
      "over",
      " kitchen",
    ]);
  });

  it("copes with accents and characters that mean something to a pattern", () => {
    expect(splitMatches("José (Plano)", "jose")).toEqual(["", "José", " (Plano)"]);
    expect(splitMatches("Roof (2nd floor)", "(2nd")).toEqual(["Roof ", "(2nd", " floor)"]);
    expect(splitMatches("Nothing here", "xyz")).toEqual(["Nothing here"]);
  });
});
