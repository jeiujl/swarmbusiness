import { afterAll, beforeAll, expect, it, vi } from "vitest";
import type * as Engine from "@/lib/engine";
import { ITEMS } from "./support/book";
import { handIn, openShop, startServer, type Client, type OrderBody, type PageBody, type TestServer } from "./support/server";

/** After a change to the catalog every open order is read again, and looking at it twice does not do it twice. */

const reads = vi.hoisted(() => ({ texts: [] as string[] }));
vi.mock("@/lib/engine", async (original) => {
  const engine = await original<typeof Engine>();
  const runEngine: typeof Engine.runEngine = (request, book) => {
    reads.texts.push(request.text);
    return engine.runEngine(request, book);
  };
  return { ...engine, runEngine };
});

let server: TestServer;
let api: Client;

beforeAll(async () => {
  server = await startServer();
  ({ api } = await openShop(server.db));
});
afterAll(() => server.close());

/** How many requests are read while something is done. */
async function readsIn(work: () => Promise<unknown>): Promise<number> {
  reads.texts.length = 0;
  await work();
  return reads.texts.length;
}

it("reads an open request once for each catalog, however often somebody looks", async () => {
  const texts = ["12 QO120", "3 QO230\n1 TRCFD455", "2 QO120 and call me"];
  const orders: OrderBody[] = [];
  expect(await readsIn(async () => { for (const text of texts) orders.push(await handIn(api, text)); })).toBe(3);

  const list = () => api.get<PageBody<{ orderId: string }>>("/documents?status=open");
  const every = () => Promise.all(orders.map(({ id }) => api.get(`/orders/${id}`)));
  expect(await readsIn(list)).toBe(0);
  expect(await readsIn(every)).toBe(0);

  for (const cost of [6.5, 7]) {
    const changed = await api.put("/items", { items: [{ id: ITEMS[0].id, cost }] });
    expect(changed.status).toBe(200);
    expect(await readsIn(list)).toBe(3);
    expect(await readsIn(async () => { await list(); await every(); })).toBe(0);
    const accept = () => api.patch(`/orders/${orders[0].id}/lines/L1`, { qty: 4 });
    expect(await readsIn(accept)).toBe(0);
  }
});
