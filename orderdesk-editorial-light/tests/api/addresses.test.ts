import { getPathMatch } from "next/dist/shared/lib/router/utils/path-match";
import { describe, expect, it } from "vitest";
import { GET, POST } from "@/app/api/v1/[...path]/route";
import config from "../../next.config";

/** An address that cannot be read never gets to the route it was meant for. */

const canBeRead = (address: string): boolean => {
  try {
    decodeURIComponent(address);
    return true;
  } catch {
    return false;
  }
};

/** Whether an address goes to the route that says what is wrong with it, matched the way Next does. */
async function isCaught(): Promise<(address: string) => boolean> {
  const rules = await config.rewrites?.();
  const first = Array.isArray(rules) ? [] : (rules?.beforeFiles ?? []);
  const matches = first.map(({ source }) => getPathMatch(source, { strict: true, removeUnnamedParams: true, sensitive: true }));
  return (address) => matches.some((match) => match(address) !== false);
}

describe("an address that cannot be read", () => {
  it.each([
    "/api/v1/items/%E0%A4%A",
    "/api/v1/items/%",
    "/api/v1/items/50%",
    "/api/v1/items/100%25%",
    "/api/v1/items/%zz",
    "/api/v1/items/%ff",
    "/api/v1/quotes/%C3/html",
    "/api/v1/%A4",
    "/api/v1/items/%ED%A0%80",
    "/api/v1/items/%C0%AF",
  ])("is caught before it is looked for: %s", async (address) => {
    expect(canBeRead(address)).toBe(false);
    expect((await isCaught())(address)).toBe(true);
  });

  it.each([
    "/api/v1/items/6205-2RS",
    "/api/v1/items/1%2F2-13",
    "/api/v1/items/100%25",
    "/api/v1/items/%c3%a9",
    "/api/v1/items/%E2%82%AC",
    "/api/v1/items/%F0%9F%94%A9",
    "/api/v1/orders/ord_1/lines/L1",
    "/api/v1/openapi.json",
    "/quotes/%",
  ])("leaves every other one alone: %s", async (address) => {
    expect((await isCaught())(address)).toBe(false);
  });

  it("is caught exactly when it cannot be read", async () => {
    const caught = await isCaught();
    let seed = 7;
    const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    // Mostly bytes at the edges of what may follow what.
    const bytes = ["7F", "80", "8F", "90", "9f", "A0", "BF", "C1", "C2", "DF", "E0", "E1", "EC", "ED", "EE", "EF", "F0", "F1", "F3", "F4", "F5", "4", "G1"];
    const wrong: string[] = [];
    let unreadable = 0;
    for (let i = 0; i < 40_000; i++) {
      const word = Array.from({ length: 1 + random(5) }, () => (random(6) === 0 ? "a" : `%${bytes[random(bytes.length)]}`)).join("");
      const address = `/api/v1/items/${word}`;
      if (!canBeRead(address)) unreadable += 1;
      if (caught(address) === canBeRead(address)) wrong.push(address);
    }
    expect(wrong).toEqual([]);
    expect(unreadable).toBeGreaterThan(1_000);
    expect(40_000 - unreadable).toBeGreaterThan(1_000);
  });

  it("gets an answer like every other error here", async () => {
    for (const [method, call] of [["GET", GET], ["POST", POST]] as const) {
      const answer = await call(new Request("http://localhost/api/v1/items/%E0%A4%A", { method }));
      expect(answer.status).toBe(400);
      expect(answer.headers.get("content-type")).toContain("application/problem+json");
      expect(await answer.json()).toMatchObject({
        code: "malformed-request",
        detail: "The address has a percent sign that stands for no character. Write a percent sign itself as %25.",
      });
    }
    const missing = await GET(new Request("http://localhost/api/v1/itemz/100%25"));
    expect(await missing.json()).toMatchObject({ status: 404, code: "not-found" });
  });
});
