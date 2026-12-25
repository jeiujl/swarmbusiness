import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeCode, readCode } from "../code";

describe("a code", () => {
  const some = Array.from({ length: 3000 }, () => makeCode(crypto.getRandomValues(new Uint8Array(8))));

  it("is a word and four digits that can’t be mistaken for letters", () => {
    for (const code of some) expect(code).toMatch(/^[a-z]{4,6}[2-9]{4}$/);
  });

  it("is rarely the same twice", () => {
    expect(new Set(some).size).toBeGreaterThan(some.length * 0.98);
  });

  it("can always be read back, however it was typed", () => {
    for (const code of some.slice(0, 200)) expect(readCode(code)).toBe(code);
    for (const typed of ["OTTER4729", "Otter 4729", " otter-4729 ", "otter_4729"]) expect(readCode(typed)).toBe("otter4729");
  });

  it("is nothing else", () => {
    for (const junk of [null, undefined, 7, "", "otter", "4729", "otter472", "otter47291", "otter4710", "qwerty4729", "otter4729<script>", "otter4729".repeat(9)]) expect(readCode(junk)).toBeNull();
  });
});

describe("who sent whom", () => {
  const storage = (): Storage => {
    const kept = new Map<string, string>();
    return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) } as Storage;
  };
  /** A fresh page at this address. The module keeps things in memory, so it loads again. */
  async function visit(search: string) {
    vi.resetModules();
    vi.stubGlobal("location", { search, origin: "https://textpilot.app" });
    return import("../referral");
  }

  beforeEach(() => {
    vi.stubGlobal("localStorage", storage());
    vi.stubGlobal("sessionStorage", storage());
  });
  afterEach(() => vi.unstubAllGlobals());

  it("gives each visitor one code and keeps it", async () => {
    const mine = (await visit("")).myCode();
    expect(readCode(mine)).toBe(mine);
    expect((await visit("")).myCode()).toBe(mine);
  });

  it("remembers who they came from for as long as they’re here", async () => {
    expect((await visit("?ref=otter4729")).arrivedFrom()).toBe("otter4729");
    expect((await visit("")).arrivedFrom()).toBe("otter4729");
    vi.stubGlobal("sessionStorage", storage());
    expect((await visit("")).arrivedFrom()).toBeNull();
  });

  it("goes by the latest link", async () => {
    (await visit("?ref=otter4729")).arrivedFrom();
    expect((await visit("?ref=maple8265")).arrivedFrom()).toBe("maple8265");
  });

  it("never counts their own", async () => {
    const mine = (await visit("")).myCode();
    expect((await visit(`?ref=${mine}`)).arrivedFrom()).toBeNull();
  });

  it("ignores anything that isn’t a code", async () => {
    expect((await visit("?ref=%3Cscript%3E")).arrivedFrom()).toBeNull();
    expect((await visit("?ref=")).arrivedFrom()).toBeNull();
  });

  it("still works where storage is refused", async () => {
    const refuse = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("denied"); } };
    vi.stubGlobal("localStorage", refuse);
    vi.stubGlobal("sessionStorage", refuse);
    const page = await visit("?ref=otter4729");
    expect(page.myCode()).toBe(page.myCode());
    expect(page.arrivedFrom()).toBe("otter4729");
  });

  it("makes an address people can type", async () => {
    const page = await visit("");
    expect(page.inviteUrl("otter4729")).toBe("https://textpilot.app/r/otter4729");
    expect(page.siteHost()).toBe("textpilot.app");
  });
});
