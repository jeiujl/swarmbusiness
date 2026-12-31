import { describe, expect, it } from "vitest";
import { linesOf, read } from "./engine-lines";

/** A day can say when the goods are due, when our answer is, or only when something happened. */

const needByOf = (text: string) => read(text).header.needBy?.value ?? null;
const topicsOf = (text: string) => read(text).remarks.map(({ topic }) => topic);

describe("when our answer is due", () => {
  it.each([
    "4 QO120\nPlease confirm price by Thursday",
    "4 QO120\nOrder confirmation needed by EOD",
    "4 QO120\nconfirm by Friday please",
    "4 QO120\nLet me know by Wednesday if you have them",
    "4 QO120\nI need an answer by Friday",
    "4 QO120\nneed to know the total before Thursday",
    "4 QO120\nPlease acknowledge receipt of this PO by Thursday",
    "4 QO120\nget back to me by Friday with a number",
  ])("is no day for the goods, and somebody reads it: %s", (text) => {
    expect(needByOf(text)).toBeNull();
    expect(topicsOf(text)).toEqual(["reply"]);
    expect(linesOf(text)).toEqual(["4 QO120"]);
  });
});

describe("two days in one sentence", () => {
  it.each([
    "4 QO120\nneed pricing by Friday and material by the 20th",
    "4 QO120\nquote by Friday please, parts on site by the 20th",
    "4 QO120\nneed numbers today and delivery on the 20th",
  ])("keep apart: %s", (text) => {
    expect(needByOf(text)).toBe("2027-01-20");
    expect(topicsOf(text)).toEqual(["reply"]);
  });
});

describe("when something else is", () => {
  it.each([
    "4 QO120\nIs Mike in on Saturday?",
    "4 QO120\nAre you open on Saturday?",
    "4 QO120\nthese are for the panel I asked about this morning",
    "4 QO120\nI talked to Renee on Thursday about this",
    "4 QO120\nBoss is back Monday",
  ])("is no day for the goods either: %s", (text) => {
    expect(needByOf(text)).toBeNull();
  });
});

describe("when the goods are due", () => {
  it.each([
    "4 QO120\nplease confirm delivery by Thursday",
    "4 QO120\nneed these by Thursday",
    "4 QO120\nPlease confirm you can have these here by Thursday",
    "4 QO120\nhave to be on site Thursday",
    "4 QO120\nis it possible to have it here Thursday?",
    "4 QO120\nThursday at the latest",
    "4 QO120\ncan you confirm they will ship by Thursday",
    "4 QO120\nneed it by Thursday, let me know the price",
  ])("is the day they need them: %s", (text) => {
    expect(needByOf(text)).toBe("2027-01-14");
  });
});
