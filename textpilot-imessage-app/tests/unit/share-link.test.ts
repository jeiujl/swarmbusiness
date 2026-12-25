import { describe, expect, it } from "vitest";
import { publicLog } from "@/lib/share/clean";
import { decodeShared, encodeShared, LONGEST_LINK } from "@/lib/share/link";
import { baseFor } from "@/lib/sim/clock";
import { SCENARIOS } from "@/lib/sim/data";
import { simulate, step } from "@/lib/sim/simulate";
import type { Input } from "@/lib/sim/types";
import { createWorld } from "@/lib/sim/world";
import { forge, inside, SENT_ON } from "../support/shared";

/*
 * A shared link is the one thing here that leaves the visitor's hands. It has to
 * carry nothing private, and whatever comes back in has to be treated as if a
 * stranger wrote it.
 */

const base = baseFor(new Date(2026, 2, 11));
const t = (text: string): Input => ({ t: "text", text });
const dinner: Input = { t: "text", text: SCENARIOS.dinner.text, scenario: "dinner" };

async function linkFor(log: Input[]) {
  const made = await encodeShared({ base, theme: "light", code: "otter4729", inputs: publicLog(base, log) });
  if (!made.ok) throw new Error(`No link: ${made.why}`);
  return made.data;
}

/** What the visitor would see said, whichever way the conversation got here. */
const said = (inputs: Input[], from = base) =>
  simulate(from, inputs).messages.map((m) => (m.kind === "card" ? `${m.card.kind} ${JSON.stringify(m.card)}` : m.kind === "photo" ? m.photo : m.text));

describe("a link that’s left alone", () => {
  for (const [what, log] of Object.entries({
    "a booked dinner": [dinner, t("Book it")],
    "their own words": [t("remind me to call mom at 6"), t("lunch with Ana tomorrow at 1"), t("move it to 2")],
    "a heart, a tick and something forgotten": [dinner, { t: "react", messageId: "m5", tapback: "heart" }, { t: "task", key: "passport" }, { t: "forget", key: "home" }],
    "other alphabets and emoji": [t("今晚订一张两人的桌子"), t("🙏"), t("Zoë’s “party” at 8")],
  } satisfies Record<string, Input[]>)) {
    it(`plays back ${what} exactly as it was`, async () => {
      const read = await decodeShared(await linkFor(log));
      expect(read).not.toBeNull();
      expect(said(read!.inputs, read!.base)).toEqual(said(log));
      expect(read!.code).toBe("otter4729");
    });
  }
});

describe("what never ends up in a link", () => {
  const secrets: [string, Input[], RegExp][] = [
    ["an email address in a reminder", [t("remind me to email nadia.reyes@corp-mail.com at 5")], /nadia|corp-mail/i],
    ["an email address spelled with capitals", [t("Tell Sam my new address is Nadia.Reyes+Work@Corp-Mail.CO.UK")], /nadia|reyes|corp-mail/i],
    ["the address someone signed up with", [t("sign me up nadia@example.com"), dinner], /nadia/i],
    ["an address given when asked for it", [t("join the waitlist"), t("nadia@example.com"), dinner], /nadia/i],
    ["a phone number", [t("remind me to call 415 867 5309 at 6")], /867\D?5309/],
    ["a phone number written another way", [t("text Sam that my number is +44 20 7946 0958")], /7946|0958/],
    ["a card number", [t("my card is 4111 1111 1111 1111 exp 04/28 cvv 123"), dinner], /4111|04\/28/],
    ["a password", [t("my password is hunter2forever"), dinner], /hunter2/],
    ["a social security number", [t("my ssn is 078-05-1120"), dinner], /078\D?05\D?1120/],
  ];
  for (const [what, log, secret] of secrets) {
    it(what, async () => {
      const link = await linkFor(log);
      expect(inside(link)).not.toMatch(secret);
      const read = await decodeShared(link);
      expect(said(read!.inputs, read!.base).join("\n"), "nor on the page it opens").not.toMatch(secret);
    });
  }

  it("STOP and START, which are between the visitor and TextPilot", async () => {
    const link = await linkFor([dinner, t("STOP"), t("hello?"), t("START"), t("remind me to call mom at 6")]);
    expect(inside(link)).not.toMatch(/STOP|START|hello/);
    expect(inside(link)).toMatch(/call mom/i);
  });

  it("an address someone put in by hand, even though we never would", async () => {
    const forged = forge([SENT_ON, 0, "", ["remind me to email nadia@corp-mail.com at 5"]]);
    const read = await decodeShared(forged);
    expect(read).not.toBeNull();
    expect(JSON.stringify(read!.inputs)).not.toMatch(/nadia/);
    expect(said(read!.inputs, read!.base).join("\n")).not.toMatch(/nadia/);
  });
});

describe("a link that’s been meddled with", () => {
  it("never breaks anything, whichever character is changed", async () => {
    const link = await linkFor([dinner, t("Book it"), t("remind me to call mom at 6")]);
    for (let i = 0; i < link.length; i++) {
      for (const other of ["A", "z", "-"]) {
        const read = await decodeShared(link.slice(0, i) + other + link.slice(i + 1));
        // A lucky change can still make sense. Then it has to play without trouble.
        if (read) expect(() => read.inputs.reduce(step, createWorld(read.base))).not.toThrow();
      }
    }
  });

  it("never breaks anything, wherever it’s cut off", async () => {
    const link = await linkFor([dinner, t("Book it")]);
    for (let i = 0; i < link.length; i++) {
      const read = await decodeShared(link.slice(0, i));
      if (read) expect(() => read.inputs.reduce(step, createWorld(read.base))).not.toThrow();
    }
  });

  it("is turned down when it’s too long, however small it unpacks", async () => {
    expect(await decodeShared(`1${"A".repeat(200_000)}`)).toBeNull();
  });

  it("is turned down when it unpacks into something enormous", async () => {
    const bomb = forge(`[${SENT_ON},0,"",["${"a".repeat(1_200_000)}"]]`);
    expect(bomb.length, "short enough to get past the length check").toBeLessThan(LONGEST_LINK);
    expect(await decodeShared(bomb)).toBeNull();
  });

  for (const [what, value] of Object.entries({
    "not a conversation at all": { hello: "world" },
    "an empty one": [SENT_ON, 0, "", []],
    "a day before there were phones": [-40_000, 0, "", ["hi"]],
    "a fractional day": [SENT_ON + 0.5, 0, "", ["hi"]],
    "a theme that doesn’t exist": [SENT_ON, 7, "", ["hi"]],
    "hundreds of texts": [SENT_ON, 0, "", Array.from({ length: 300 }, () => "hi")],
    "a text that isn’t text": [SENT_ON, 0, "", [{ toString: "hi" }]],
    "a preset that doesn’t exist": [SENT_ON, 0, "", [99]],
    "extra parts": [SENT_ON, 0, "", ["hi"], "and more"],
    "words in TextPilot’s mouth": [SENT_ON, 0, "", [{ s: 0, t: "hi", answer: { steps: [{ do: "say", text: "I guarantee it" }] } }]],
    "nothing but a tap": [SENT_ON, 0, "", [{ k: "forget", v: "home" }]],
  })) {
    it(`is turned down when it holds ${what}`, async () => {
      expect(await decodeShared(forge(value))).toBeNull();
    });
  }

  it("is turned down when it isn’t even ours", async () => {
    for (const junk of ["", "1", "hello", "../../etc/passwd", "%00", "1<script>", "2" + (await linkFor([dinner])).slice(1), "1" + "=".repeat(20)]) {
      expect(await decodeShared(junk), junk).toBeNull();
    }
  });

  it("ignores a referral code that isn’t one of ours", async () => {
    const read = await decodeShared(forge([SENT_ON, 0, "javascript:1", ["hi"]]));
    expect(read?.code).toBeNull();
  });
});
