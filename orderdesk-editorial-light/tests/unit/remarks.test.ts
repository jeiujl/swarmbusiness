import { describe, expect, it } from "vitest";
import { CUSTOMERS } from "@/data/customers";
import { RFQS } from "@/data/rfqs";
import { runEngine } from "@/lib/engine";
import type { RemarkTopic } from "@/lib/types";

/** What a message says besides the goods, and somebody has to read before the quote goes out. */

const AT = "2027-01-12T15:00:00.000Z";
const DORSEY = CUSTOMERS.find(({ name }) => name.startsWith("Dorsey"))!;
const EXEMPT = CUSTOMERS.find(({ taxExempt }) => taxExempt)!;

function remarksOf(text: string, more: { from?: { name: string; email: string } } = {}) {
  const { remarks } = runEngine({ text, receivedAt: AT, ...more });
  return remarks.map(({ start, end, ...rest }) => ({ ...rest, text: text.slice(start, end) }));
}
const demo = (id: string) => {
  const { body, from, subject } = RFQS.find((rfq) => rfq.id === id)!;
  return runEngine({ text: body, from, subject, receivedAt: AT });
};
const topicsOf = (text: string) => remarksOf(text).map(({ topic }) => topic);

describe("what a message says besides the goods", () => {
  it.each<[RemarkTopic, string, string]>([
    ["tax", "Need 10 QO120. We are tax exempt, cert on request.", "We are tax exempt, cert on request."],
    ["tax", "10 QO120\nThis is for resale.", "This is for resale."],
    ["bill-to", "Need 10 QO120, charge it to Dorsey", "charge it to Dorsey"],
    ["bill-to", "10 QO120\nPut it on the Dorsey account please", "Put it on the Dorsey account please"],
    ["payment", "Need 10 QO120. Can I pay with a card?", "Can I pay with a card?"],
    ["payment", "10 QO120\nCOD is fine", "COD is fine"],
    ["earlier-order", "Need 10 QO120. The last box came crushed, need a credit.", "The last box came crushed, need a credit."],
    ["earlier-order", "10 QO120. Also you shorted me 2 HOM120 on Friday's truck", "you shorted me"],
    ["papers", "Quote 10 QO120 and send cut sheets with it.", "send cut sheets with it"],
    ["papers", "10 QO120\nneed a W9 for our office", "need a W9 for our office"],
    ["delivery", "Need 10 QO120. Call Danny before the truck leaves.", "Call Danny before the truck leaves."],
    ["delivery", "10 QO120, ship complete", "ship complete"],
    ["delivery", "10 QO120\nhold them until the 20th", "hold them until the 20th"],
    ["price", "10 QO120. Graybar is cheaper, can you match them?", "Graybar is cheaper, can you match them?"],
    ["reply", "10 QO120\nneed the price back by noon", "need the price back by noon"],
    ["question", "Need 10 QO120. What did we pay for those last time?", "What did we pay for those last time?"],
    ["change", "Same as last time but double the wire", "double the wire"],
    ["goods", "need 10 QO120, ladders and mortar", "ladders and mortar"],
    ["goods", "10 QO120\nneed ladders too", "ladders"],
    ["goods", "10 QO120, snap in", "snap in"],
  ])("%s: %s", (topic, text, said) => {
    const found = remarksOf(text).filter((remark) => remark.topic === topic);
    expect(found.map((remark) => remark.text)).toHaveLength(1);
    expect(found[0].text).toContain(said.replace(/[.?]$/, ""));
  });

  it("names the account that is to pay, unless it is their own", () => {
    expect(remarksOf("Need 10 QO120, charge it to Dorsey")[0].customerId).toBe(DORSEY.id);
    expect(remarksOf("Need 10 QO120, charge it to Smith & Sons")[0]).toEqual({ topic: "bill-to", text: "charge it to Smith & Sons" });
    const { name, email } = DORSEY.contacts[0];
    expect(remarksOf("Need 10 QO120, charge it to Dorsey", { from: { name, email } })).toEqual([]);
  });

  it("says nothing of tax for an account that pays none", () => {
    const { name, email } = EXEMPT.contacts[0];
    expect(remarksOf("Need 10 QO120. We are tax exempt.", { from: { name, email } })).toEqual([]);
  });

  it("leaves small talk, greetings and what the order knows already alone", () => {
    for (const text of [
      "Morning Renee, hope you had a good weekend. Need 10 QO120, thanks a bunch.",
      "Can you quote me 10 QO120?",
      "Could I get pricing and availability on 10 QO120 please?",
      "10 QO120, need them by Friday",
      "Need 10 QO120. PO 4471. Ship to 3300 Auburn St, Rockford.",
      "10 QO120 for the Miller job, my guy will pick it up",
      "Got a big one coming up. 10 QO120 to start.",
      "10 QO120\n\nThanks,\nDanny Kowal\nKowal Electric\n815-555-0100",
      "How are you guys doing? Need 10 QO120.",
    ]) {
      expect(remarksOf(text), text).toEqual([]);
    }
  });

  it("quotes only the part of a sentence that is about it", () => {
    expect(remarksOf("Need 10 QO120, please call before the truck leaves, and 5 HOM120")).toEqual([
      { topic: "delivery", text: "please call before the truck leaves" },
    ]);
  });

  it("ends a line where its item ends", () => {
    const [line] = runEngine({ text: "10 QO120, ladders and mortar", receivedAt: AT }).lines;
    expect(line.source.text).toBe("10 QO120");
  });

  it("knows the writer's name when it stands below the list", () => {
    const from = { name: "Kyle Amundson", email: "kyle@riverwardelectric.example" };
    expect(runEngine({ text: "10 QO120\nKyle", receivedAt: AT, from }).remarks).toEqual([]);
  });

  it("does not list goods that are on a line", () => {
    expect(topicsOf("10 QO120\n2 ladders\n1 pallet of mortar")).toEqual([]);
  });

  it("keeps to the messages that are read, and never repeats a place", () => {
    const text = "Need 10 QO120.\n\nOn Mon, Jan 4, 2027 at 9:12 AM Renee Kowalczyk wrote:\n> Do you want us to call before the truck leaves?";
    expect(remarksOf(text)).toEqual([]);
    const { remarks } = demo("RFQ-2039");
    remarks.forEach((remark, i) => expect(remark.start).toBeGreaterThanOrEqual(remarks[i - 1]?.end ?? 0));
  });

  it("finds them in the demo mail that has them", () => {
    const said = (id: string) => demo(id).remarks.map(({ topic }) => topic);
    expect(said("RFQ-2034")).toContain("change");
    expect(said("RFQ-2039")).toEqual(["delivery", "reply"]);
    expect(said("RFQ-2008")).toEqual(["delivery"]);
  });
});
