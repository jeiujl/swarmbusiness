import { describe, expect, it } from "vitest";
import { linesOf, read } from "./engine-lines";

/** Whether somebody comes for the order, or we bring it. */

const deliveryOf = (text: string) => read(text).header.delivery;

describe("somebody comes for it", () => {
  it.each([
    "4 QO120, will pick up",
    "4 QO120, picking up at noon",
    "4 QO120. Mike will be in to get them this afternoon",
    "4 QO120\nI'll swing by around 2",
    "4 QO120, my guy will grab it on his way",
    "4 QO120 - pickup",
    "4 QO120\nsending Luis over for these",
    "4 QO120\nbe there in 20",
    "4 QO120, no delivery, we will pick up",
    "4 QO120\nPaso por ellos a las 3",
    "4 QO120\nwe'll come get em tomorrow",
    "4 QO120\ncan I pick these up today?",
    "4 QO120\nif you can have that ready by ten I'll swing by",
    "4 QO120\nif you have them Danny will pick them up",
    "4 QO120\ncall when you have it and we will come get it",
  ])("%s", (text) => {
    expect(deliveryOf(text)).toBe("will-call");
    expect(linesOf(text)).toEqual(["4 QO120"]);
  });
});

describe("somebody comes for something else, or nobody does", () => {
  it.each([
    "4 QO120\nPick up the return while you are here",
    "4 QO120, your driver can pick up the core",
    "4 QO120\nyour guy can pick up the bad compressor when he drops this off",
    "4 QO120\nneed someone to pick up an empty reel too",
    "4 QO120\ndon't pick up the phone, just text me",
    "4 QO120\nI have to pick up my kids at 3 so call before that",
    "4 QO120\nwe can't pick up, please deliver",
    "4 QO120\nUPS will pick up the RMA tomorrow",
    "4 QO120",
    "4 QO120\nbusiness is picking up",
    "4 QO120\nyou said we can't pick up on Saturdays",
    "4 QO120\ncan you have somebody pick up the core",
  ])("%s", (text) => {
    expect(deliveryOf(text)).toBe("delivery");
  });
});
