import { createHash } from "node:crypto";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { sha256Hex } from "@/lib/audit";
import { cases } from "../engine/cases";

const reference = (text: string) => createHash("sha256").update(text, "utf8").digest("hex");

describe("sha256Hex", () => {
  it("matches the published test vectors", () => {
    expect(sha256Hex("")).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    expect(sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(sha256Hex("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq")).toBe(
      "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1",
    );
  });

  it("agrees with node:crypto at every length around the block boundaries", () => {
    for (let length = 0; length <= 200; length += 1) {
      const text = "a".repeat(length);
      expect(sha256Hex(text), `length ${length}`).toBe(reference(text));
    }
    for (const length of [1023, 1024, 1025, 4096, 65_536])
      expect(sha256Hex("x".repeat(length))).toBe(reference("x".repeat(length)));
  });

  it("agrees with node:crypto on text beyond ASCII, at every alignment", () => {
    for (const char of ["é", "€", "ł", "日", "🧾", "\u0000", "\u2028", "\ud83d"]) {
      for (let pad = 0; pad < 70; pad += 1) {
        const text = "a".repeat(pad) + char.repeat(3);
        expect(sha256Hex(text), `${JSON.stringify(char)} after ${pad}`).toBe(reference(text));
      }
    }
  });

  it("agrees with node:crypto on arbitrary text", async () => {
    await fc.assert(
      fc.property(fc.string({ unit: "binary", maxLength: 300 }), (text) => sha256Hex(text) === reference(text)),
      cases(500),
    );
  });
});
