import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { getProviders } from "@/adapters";

const SRC = join(__dirname, "../../src");

const sources = readdirSync(SRC, { recursive: true, encoding: "utf8" })
  .filter((path) => /\.tsx?$/.test(path))
  .map((path) => ({ path, text: readFileSync(join(SRC, path), "utf8") }));

describe("getProviders", () => {
  it("only ever returns the simulated set, and always the same one", () => {
    const before = { ...process.env };
    try {
      Object.assign(process.env, { NODE_ENV: "production", RINGBACK_LIVE: "1" });
      expect(getProviders().simulated).toBe(true);
      expect(getProviders()).toBe(getProviders());
    } finally {
      process.env = before;
    }
  });
});

describe("the line between server and browser", () => {
  it("is never crossed by a screen, which may borrow types at most", () => {
    const browserCode = sources.filter(
      ({ path, text }) =>
        /^["']use client/.test(text) ||
        (/^(?:components|features|store)\//.test(path) && !/^["']use server/.test(text)),
    );
    expect(browserCode.length).toBeGreaterThan(10);
    const crossing = browserCode.filter(({ text }) =>
      /^(?:import|export) (?!type)[^;]*from ["']@\/adapters\b|\bimport\(["']@\/adapters\b/m.test(
        text,
      ),
    );
    expect(crossing.map(({ path }) => path)).toEqual([]);
  });
});

describe("the adapters", () => {
  const adapters = sources.filter(({ path }) => path.startsWith("adapters/"));

  it("reach for no network, no timers and no keys", () => {
    expect(adapters.length).toBeGreaterThan(3);
    for (const { path, text } of adapters) {
      expect(text, path).not.toMatch(/\bfetch\(|XMLHttpRequest|WebSocket|node:https?|process\.env/);
      expect(text, path).not.toMatch(/\bset(?:Timeout|Interval|Immediate)\(|Math\.random/);
    }
  });

  it("build on the rules in lib and nothing above them", () => {
    for (const { path, text } of adapters) {
      const imports = Array.from(text.matchAll(/from "(@\/[^"]+)"/g), ([, from]) => from);
      expect(
        imports.filter((from) => !from?.startsWith("@/lib/")),
        path,
      ).toEqual([]);
    }
  });
});
