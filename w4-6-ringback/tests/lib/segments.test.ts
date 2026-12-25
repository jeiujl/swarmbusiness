import { describe, expect, it } from "vitest";
import { defaultSettings } from "@/data/settings";
import { SHOPS } from "@/data/shops";
import { toE164, type E164 } from "@/adapters";
import { createSimulatedProviders } from "@/adapters/simulated";
import { firstText } from "@/lib/engine";
import { measureText } from "@/lib/segments";

describe("measuring a text", () => {
  it("fits 160 plain characters in one segment and 153 in each once it is split", () => {
    expect(measureText("")).toEqual({ characters: 0, segments: 1, room: 160, costly: [] });
    expect(measureText("a".repeat(160)).segments).toBe(1);
    expect(measureText("a".repeat(161)).segments).toBe(2);
    expect(measureText("a".repeat(306)).segments).toBe(2);
    expect(measureText("a".repeat(307)).segments).toBe(3);
  });

  it("does not charge for curly quotes, which go out as straight ones", () => {
    const text = measureText(`We’re out on a job. ${"a".repeat(140)}`);
    expect(text).toEqual({ characters: 160, segments: 1, room: 160, costly: [] });
    expect(measureText("“Back soon”").costly).toEqual([]);
  });

  it("names the characters that make a text cost more", () => {
    expect(measureText("On our way 🔧🔧 see you soon")).toMatchObject({
      room: 70,
      segments: 1,
      costly: ["🔧"],
    });
    expect(measureText(`Ça va? ${"a".repeat(64)}`).segments).toBe(1);
    expect(measureText(`ça va? ${"a".repeat(64)}`)).toMatchObject({ segments: 2, costly: ["ç"] });
  });

  it("counts brackets double", () => {
    expect(measureText("[ok]").characters).toBe(6);
  });

  it("agrees with what the phone side would bill", async () => {
    const { sms } = createSimulatedProviders();
    const [from, to] = [toE164("416-555-0105"), toE164("416-555-0127")] as [E164, E164];
    for (const shop of SHOPS) {
      const settings = defaultSettings(shop);
      for (const [name, greeting] of Object.entries(settings.greetings)) {
        const text = firstText(greeting, shop, settings, "2026-12-23T19:42:00");
        const body = text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
        const sent = await sms.send({ from, to, body, idempotencyKey: `${shop.id}:${name}` });
        expect(sent.ok && sent.value.segments).toBe(measureText(text).segments);
      }
    }
  });
});
