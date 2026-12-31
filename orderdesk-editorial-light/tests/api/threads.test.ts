import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Person } from "@/lib/types";
import { BREAKER, REP } from "./support/book";
import { expectProblem, openShop, startServer, type OrderBody, type Shop, type TestServer } from "./support/server";

/** Two companies on one server: each knows its own replies in a thread, and whose words took a line off. */

let server: TestServer;
let rockRiver: Shop;
let northFork: Shop;

const ADA: Person = { ...REP, id: "ada", name: "Ada Lindholm" };

beforeAll(async () => {
  server = await startServer();
  rockRiver = await openShop(server.db);
  northFork = await openShop(server.db, { brand: { name: "North Fork Supply", email: "quotes@northfork.example" }, people: [ADA], addresses: ["northforkcounter@gmail.com"] });
});
afterAll(() => server.close());

const replyFrom = (who: string) =>
  `We'll think about it.\n\nFrom: ${who}\nSent: Tuesday, January 5, 2027 9:14 AM\nTo: Nell Harlan\nSubject: RE: breakers\n\n12 QO120 @ 9.10\n4 QO230 @ 21.00`;
const from = { name: "Nell Harlan", email: "nell@harlanmech.example" };
const readAt = async ({ api }: Shop, text: string) => (await api.post<OrderBody>("/documents", { text, from })).body;

describe("a company's own replies", () => {
  it("are no order at the company that wrote them, and an older list anywhere else", async () => {
    for (const who of ["Ada Lindholm", "Counter <counter@northfork.example>", "North Fork <northforkcounter@gmail.com>"]) {
      expect((await readAt(northFork, replyFrom(who))).lines, who).toEqual([]);
      expect((await readAt(rockRiver, replyFrom(who))).lines, who).toHaveLength(2);
    }
    // Everybody has a mailbox there.
    expect((await readAt(northFork, replyFrom("Nell Harlan <nellharlan@gmail.com>"))).lines).toHaveLength(2);
  });

  it("are known as soon as somebody joins, and when the company moves to another address", async () => {
    const lines = async (who: string) => (await readAt(northFork, replyFrom(who))).lines.length;
    expect(await lines("Nora Vance")).toBe(2);
    await northFork.api.put("/people", { people: [{ ...ADA, id: "nora", name: "Nora Vance" }] });
    expect(await lines("Nora Vance")).toBe(0);

    expect(await lines("Desk <desk@nfsupply.example>")).toBe(2);
    await northFork.api.patch("/organization", { brand: { email: "quotes@nfsupply.example" } });
    expect(await lines("Desk <desk@nfsupply.example>")).toBe(0);
  });
});

describe("a line their own words took off", () => {
  it("waits for somebody who agrees, and is put back or left off", async () => {
    const { api } = rockRiver;
    const order = await readAt(rockRiver, "12 QO120\n4 QO230\nscratch the QO230");
    expect(order).toMatchObject({ readiness: { kind: "look", lineIds: ["L2"] }, totals: { lines: 1 } });
    expect(order.lines[1]).toMatchObject({ removed: true, leftOff: { text: "scratch the QO230", how: "taken-back" } });
    expect(order.lines[0].leftOff).toBeNull();

    const refused = expectProblem(await api.post(`/orders/${order.id}/lines/L2/accept`, {}), 422, "validation-failed");
    expect(refused.detail).toBe("They took this line back: “scratch the QO230”.");
    const back = await api.patch<OrderBody>(`/orders/${order.id}/lines/L2`, { removed: false });
    expect(back.body.lines[1]).toMatchObject({ removed: false, leftOff: null, sku: { mpn: "QO230" } });
    expect(back.body.totals.lines).toBe(2);
    const off = await api.patch<OrderBody>(`/orders/${order.id}/lines/L2`, { removed: true });
    expect(off.body).toMatchObject({ readiness: { kind: "ready" }, totals: { lines: 1 } });
    expect(off.body.lines[0].sku?.id).toBe(BREAKER.id);
  });
});
