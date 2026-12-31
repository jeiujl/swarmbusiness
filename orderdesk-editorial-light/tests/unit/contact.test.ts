import { describe, expect, it } from "vitest";
import { runEngine } from "@/lib/engine";
import { nameIn } from "@/lib/engine/names";
import type { EngineInput } from "@/lib/types";

/** Whose request it is: the last person to write to us, by the name we know them by. */

const read = (text: string, from?: EngineInput["from"]) => runEngine({ text, from, receivedAt: "2027-01-12T10:30:00" });
const contact = (text: string, from?: EngineInput["from"]) => read(text, from).header.contact;
const signature = (text: string) => read(text).ignored.filter(({ reason }) => reason === "Signature").map(({ start, end }) => text.slice(start, end));

const OLDER = "On Tue, Jan 5, 2027 at 9:14 AM Jim Dorsey wrote:\n> 4 QO120\n> 2 QO230";

describe("the contact on an order", () => {
  it.each([
    ["4 QO120\n\nThanks, Dave", "Dave"],
    ["4 QO120\n\nThanks,\nMike", "Mike"],
    ["4 QO120\n\nThanks!\nMike T.", "Mike T."],
    ["4 QO120\n- Mike", "Mike"],
    ["4 QO120 please.\nMike", "Mike"],
    ["4 QO120\n\nBill", "Bill"],
    ["4 QO120\n\nMike Torres", "Mike Torres"],
    ["4 QO120\n\nMike\nField Supervisor\n815-555-0199", "Mike"],
  ])("is who signs it: %j", (text, name) => expect(contact(text)).toBe(name));

  it.each([
    ["4 QO120\n\nThanks, Renee", "one of us"],
    ["4 QO120\n\nThanks Mike", "said to him, for all we know"],
    ["4 QO120\n\nMortar", "something they want"],
    ["4 QO120\n\nMadison", "a town"],
    ["Ship to:\n\nMike", "an address"],
  ])("is nobody in %j, which is %s", (text) => expect(contact(text)).toBeNull());

  it("is the one who writes now, and not the one who wrote the list", () => {
    expect(contact(`Go ahead with these\n\nMike\n\n${OLDER}`)).toBe("Mike");
    expect(contact(`Go ahead with these\n\n${OLDER}`)).toBe("Jim Dorsey");
    expect(contact(`Go ahead with these\n\n${OLDER}`, { name: "Sam Ortiz" })).toBe("Sam Ortiz");
  });

  it("has the full name when the account has one like it", () => {
    const text = "4 QO120\n\nMike\nDorsey Mechanical";
    expect(read(text).header.customerId).toBe("C-1042");
    expect(contact(text)).toBe("Mike Dorsey");
    expect(contact(text.replace("Mike", "Mike Torres"))).toBe("Mike Torres");
  });
});

describe("a name under a message", () => {
  it("is set apart from the request", () => {
    expect(signature("4 QO120\n\nMike")).toEqual(["Mike"]);
    expect(signature("4 QO120\n\nMortar")).toEqual([]);
  });

  it.each([
    ["Mike Torres", "Mike Torres"],
    ["Regards, Mike O'Brien", "Mike O'Brien"],
    ["- Mike", "Mike"],
    ["Thank you", null],
    ["Sent from my iPhone", null],
    ["815-555-0199", null],
  ])("in %j is %j", (row, name) => expect(nameIn(row)).toBe(name));
});
