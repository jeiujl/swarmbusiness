import { describe, expect, it } from "vitest";
import { fill } from "@/lib/fill";
import {
  MAX_VALUE_LENGTH,
  cleanValue,
  demoLinkFor,
  readDemoLink,
  withoutDemoParams,
} from "./links";

const ORIGIN = "https://demo.example";
const searchOf = (link: string) => new URL(link).search;

describe("the link a caller texts to an owner", () => {
  it("opens the simulator with their name on it", () => {
    const link = demoLinkFor(ORIGIN, "roofing", {
      business: "Hail Mary Roofing",
      contact: "Dana Whitlock",
      city: "Plano",
    });
    expect(link).toBe(
      `${ORIGIN}/simulator?v=roofing&business=Hail+Mary+Roofing&contact=Dana+Whitlock&city=Plano`,
    );
  });

  it("leaves out what is not known", () => {
    const link = demoLinkFor(ORIGIN, "medspa", { business: "  ", contact: "", city: "" });
    expect(link).toBe(`${ORIGIN}/simulator?v=medspa`);
  });

  it.each([
    ["an ampersand and an apostrophe", "O'Neil & Sons"],
    ["characters that mean something in an address", "100% Clean #1 = A+B? /x;y"],
    ["accents", "Peña Façade & Dächer"],
    ["another script", "屋根工事"],
    ["an emoji", "Roof Bros 🏠"],
    ["quotes and angle brackets", `"The" <Best> Roof`],
  ])("survives a round trip with %s", (_, business) => {
    const link = demoLinkFor(ORIGIN, "auto-body", { business, contact: "", city: "" });
    expect(readDemoLink(searchOf(link))).toEqual({
      verticalId: "auto-body",
      business,
      contact: undefined,
      city: undefined,
    });
  });
});

describe("reading a link", () => {
  it("finds nothing in an ordinary address", () => {
    expect(readDemoLink("")).toBeNull();
    expect(readDemoLink("?utm_source=sms&tab=2")).toBeNull();
    expect(readDemoLink("?business=&contact=%20%20")).toBeNull();
  });

  it("takes any part on its own", () => {
    expect(readDemoLink("?v=cleaning")).toMatchObject({ verticalId: "cleaning" });
    expect(readDemoLink("?business=Apex")).toMatchObject({ business: "Apex" });
  });

  it("forgives the case and spaces of an industry typed by hand", () => {
    expect(readDemoLink("?v=%20MedSpa ")).toMatchObject({ verticalId: "medspa" });
  });

  it.each(["dentistry", "__proto__", "constructor", "roofing,medspa", "../roofing", "0"])(
    "ignores the unknown industry %s and keeps the rest",
    (industry) => {
      const link = readDemoLink(`?v=${encodeURIComponent(industry)}&business=Apex`);
      expect(link).toEqual({
        verticalId: undefined,
        business: "Apex",
        contact: undefined,
        city: undefined,
      });
    },
  );

  it("uses the first value when a parameter is repeated", () => {
    expect(readDemoLink("?business=First&business=Second")).toMatchObject({ business: "First" });
  });

  it("does not throw on broken percent codes", () => {
    expect(readDemoLink("?business=%E0%A4%A&city=%")).toMatchObject({ city: "%" });
  });
});

describe("values from outside", () => {
  it("are cut at 60 characters without splitting one in half", () => {
    expect(cleanValue("a".repeat(500))).toHaveLength(MAX_VALUE_LENGTH);
    const houses = Array.from(cleanValue("🏠".repeat(100)));
    expect(houses).toHaveLength(MAX_VALUE_LENGTH);
    expect(houses.every((char) => char === "🏠")).toBe(true);
  });

  it("stay on one line, without control characters", () => {
    expect(cleanValue(" Apex\r\nRoofing\u0000\tLLC\u2028 ")).toBe("Apex Roofing LLC");
  });

  it("cannot turn the text around them back to front or hide in it", () => {
    expect(cleanValue("Apex\u202Egnifoor\u202C")).toBe("Apex gnifoor");
    expect(cleanValue("\u200B\uFEFF\u2060")).toBe("");
  });

  it("keep markup as the plain characters it is made of", () => {
    const script = "<script>alert(1)</script>";
    expect(cleanValue(script)).toBe(script);
  });

  it("cannot smuggle a blank into our own copy", () => {
    const business = cleanValue("{owner}{caller}");
    expect(business).toBe("ownercaller");
    expect(fill("Hi from {business}", { business, owner: "Dana" })).toBe("Hi from ownercaller");
  });

  it("are cheap to refuse even when they are enormous", () => {
    const started = performance.now();
    cleanValue(" ".repeat(5_000_000));
    expect(performance.now() - started).toBeLessThan(200);
  });
});

describe("cleaning the address bar", () => {
  it("removes our parameters and nobody else's", () => {
    expect(
      withoutDemoParams(`${ORIGIN}/simulator?v=roofing&utm_source=sms&business=Apex&city=Plano#top`),
    ).toBe("/simulator?utm_source=sms#top");
  });

  it("removes them even when they made no sense", () => {
    expect(withoutDemoParams(`${ORIGIN}/roi?v=dentistry&business=`)).toBe("/roi");
  });

  it("leaves an address without them alone", () => {
    expect(withoutDemoParams(`${ORIGIN}/inbox?view=all%20open#a`)).toBeNull();
  });

  it("leaves no lone question mark", () => {
    expect(withoutDemoParams(`${ORIGIN}/?v=medspa&contact=Dana`)).toBe("/");
  });
});
