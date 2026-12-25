import { describe, expect, it } from "vitest";
import { HIDDEN } from "@/lib/sim/text";
import { simulate } from "@/lib/sim/simulate";
import type { Input } from "@/lib/sim/types";
import { publicLog, publicText } from "../clean";
import { base, preset, t } from "./stories";

const texts = (inputs: Input[]) => inputs.flatMap((i) => (i.t === "text" ? [i.text] : []));

describe("what strangers may see of a text", () => {
  it("leaves an ordinary one alone", () => {
    for (const text of ["Book dinner for 4 Friday", "20% tip on 84", "Tell Sam I’m running late 🙏", "move it to 2"]) expect(publicText(text)).toBe(text);
  });

  it("swaps out an address or a number and keeps the rest", () => {
    const text = publicText("Tell Ana I moved, it’s nadia.reyes@corp-mail.com or 415 867 5309");
    expect(text).not.toMatch(/nadia|corp-mail|867/);
    expect(text).toMatch(/^Tell Ana I moved/);
  });

  it("hides all of one with a secret in it", () => {
    expect(publicText("my password is hunter2forever")).toBe(HIDDEN);
    expect(publicText("card 4111 1111 1111 1111")).toBe(HIDDEN);
  });
});

describe("what leaves the page", () => {
  it("has no sign-ups in it, however they were made", () => {
    const log = [t("join the waitlist"), t("nadia@example.com"), preset("dinner"), t("sign me up jo@example.com"), t("Book it")];
    expect(texts(publicLog(base, log))).toEqual(["Book dinner for 4 Friday", "Book it"]);
  });

  it("has neither STOP nor START in it, nor anything said in between", () => {
    const log = [preset("dinner"), t("STOP"), t("is anyone there"), t("START"), t("Book it")];
    expect(texts(publicLog(base, log))).toEqual(["Book dinner for 4 Friday", "Book it"]);
  });

  it("is the same when it’s cleaned twice", () => {
    const log = [t("remember my email is nadia@corp-mail.com"), t("remind me to call 415 867 5309 at 6"), preset("receipt")];
    const once = publicLog(base, log);
    expect(publicLog(base, once)).toEqual(once);
  });

  it("keeps a tapback on the message it was put on when texts before it are left out", () => {
    const log: Input[] = [t("join the waitlist"), t("nadia@example.com"), preset("dinner")];
    const held = simulate(base, log).messages.find((m) => m.kind === "card")!;
    const shown = simulate(base, publicLog(base, [...log, { t: "react", messageId: held.id, tapback: "heart" }]));
    expect(shown.messages.filter((m) => m.tapback).map((m) => m.kind)).toEqual(["card"]);
  });

  it("forgets the right thing when what it was called has been masked", () => {
    const log = [t("remember my landlord's number is 415 867 5309")];
    const memory = simulate(base, log).memories.find((m) => /5309/.test(m.text));
    expect(memory, "it was remembered").toBeDefined();
    const shown = simulate(base, publicLog(base, [...log, { t: "forget", key: memory!.key }]));
    expect(shown.memories.map((m) => m.text).join(" ")).not.toMatch(/landlord/);
  });
});
