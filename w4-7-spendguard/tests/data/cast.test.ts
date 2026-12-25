import { describe, expect, it } from "vitest";
import { AGENTS } from "@/lib/data/agents";
import { CATEGORIES } from "@/lib/data/categories";
import { REVIEWERS } from "@/lib/data/people";
import { DEFAULT_BUDGETS } from "@/lib/policy/defaults";
import type { Vendor } from "@/lib/types";
import { BANNED_IN_TEXT, SEED } from "./support";

const vendors = Object.values(SEED.vendors);
const withStatus = (status: Vendor["status"]) => vendors.filter((vendor) => vendor.status === status);
const isInvented = (vendor: Vendor) => vendor.domain.endsWith(".example");

describe("the people and agents", () => {
  it("has three reviewers, with the controller signed in first", () => {
    expect(REVIEWERS.map(({ id, name, title }) => [id, name, title])).toEqual([
      ["marisol-vega", "Marisol Vega", "Controller"],
      ["tobias-lindqvist", "Tobias Lindqvist", "Chief Financial Officer"],
      ["ifeoma-okafor", "Ifeoma Okafor", "Director of Procurement"],
    ]);
    expect(SEED.reviewers).toEqual(REVIEWERS);
  });

  it("has the ten agents, their owners, what they may buy and their owners' limits", () => {
    const facts = AGENTS.map(({ id, name, owner, allowedCategories, ownerLimitCents }) => [
      id, name, owner.name, owner.title, allowedCategories, ownerLimitCents,
    ]);
    expect(facts).toEqual([
      ["procurement", "Procurement Agent", "Ifeoma Okafor", "Director of Procurement",
        ["saas", "api-credits", "hardware", "office", "data", "telecom"], null],
      ["marketing-ops", "Marketing Ops Agent", "Caleb Renner", "VP Marketing",
        ["advertising", "saas", "events", "data"], null],
      ["dev-infra", "Dev Infra Agent", "Priyanka Raman", "Head of Platform Engineering",
        ["cloud", "dev-tools", "api-credits", "saas"], null],
      ["office-ops", "Office Ops Agent", "Joanne Kessler", "Office Manager", ["office", "events"], 1_500_00],
      ["support-ops", "Support Ops Agent", "Luis Ferreira", "Head of Customer Support", ["saas", "telecom"], null],
      ["recruiting", "Recruiting Agent", "Hannah Moreau", "Talent Lead", ["saas", "advertising", "data", "events"], null],
      ["travel", "Travel Desk Agent", "Samir Haddad", "Travel Coordinator", ["travel", "events"], 2_500_00],
      ["research", "Research Agent", "Elin Sandström", "Director of Strategy",
        ["data", "api-credits", "contractors"], null],
      ["fleet-ops", "Fleet Ops Agent", "Wendell Brooks", "Fleet Operations Manager",
        ["hardware", "telecom", "contractors", "saas"], null],
      ["learning", "Learning Agent", "Dana Whitlock", "Learning Manager", ["training", "events", "saas"], 1_000_00],
    ]);
  });

  it("gives every agent a budget, and no budget to anyone else", () => {
    expect(Object.keys(DEFAULT_BUDGETS).toSorted()).toEqual(AGENTS.map(({ id }) => id).toSorted());
  });
});

describe("the vendors", () => {
  it("has at least 48, most of them approved", () => {
    expect(withStatus("approved")).toHaveLength(44);
    expect(withStatus("unknown")).toHaveLength(9);
    expect(withStatus("blocked")).toHaveLength(7);
  });

  it("uses real company names only for approved vendors", () => {
    expect(vendors.filter((vendor) => !isInvented(vendor) && vendor.status !== "approved")).toEqual([]);
    expect(withStatus("approved").filter(isInvented).map(({ name }) => name).toSorted())
      .toEqual(["Blue Linden Coffee", "Kettle & Crate Catering", "Swatara Pallet Exchange"]);
  });

  it("says nothing about a real company beyond Marrowby's own arrangement", () => {
    const accusations = /fraud|scam|fake|complain|sued|lawsuit|breach|mislead|overcharg/i;
    const judgments = /outage|poor|fail|bad|worse|unreliable|risk|problem|warning/i;
    for (const vendor of vendors.filter((item) => !isInvented(item))) {
      expect(vendor.riskNote, vendor.name).not.toMatch(accusations);
      expect(vendor.riskNote, vendor.name).not.toMatch(judgments);
    }
  });

  it("has unique ids, names and web addresses, known categories and usable price ranges", () => {
    for (const field of ["id", "name", "domain"] as const) {
      expect(new Set(vendors.map((vendor) => vendor[field].toLowerCase())).size, field).toBe(vendors.length);
    }
    const categories = CATEGORIES.map(({ id }) => id);
    for (const { name, category, typicalPrice, riskNote } of vendors) {
      expect(categories, name).toContain(category);
      expect(typicalPrice.lowCents, name).toBeGreaterThan(0);
      // A range with equal ends would read "the usual $250.00 to $250.00".
      expect(typicalPrice.highCents, name).toBeGreaterThan(typicalPrice.lowCents);
      expect(riskNote, name).toMatch(/^[A-Z0-9].*\.$/);
      expect(riskNote, name).not.toMatch(BANNED_IN_TEXT);
    }
  });

  it("has exactly one name that imitates an approved vendor", () => {
    const imitations = Object.values(SEED.evaluations).filter(({ checks }) =>
      checks.some(({ evidence }) => evidence?.kind === "vendor" && evidence.lookalikeOf),
    );
    // Notlon only asks to be paid once the demo runs, so nothing in the history imitates anyone.
    expect(imitations).toEqual([]);
    expect(SEED.vendors.notlon.name).toBe("Notlon");
    expect(SEED.vendors.notion.status).toBe("approved");
  });
});
