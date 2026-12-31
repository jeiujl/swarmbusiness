import { connect as dial, createServer, type AddressInfo, type Server, type Socket } from "node:net";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PATIENCE } from "@/server/db/client";
import { logOutput } from "@/server/log";
import { expectProblem, handIn, nobody, openShop, setEnv, startServer, type Client, type TestServer } from "./support/server";

/**
 * A database that keeps everybody waiting: one that holds a table, and one that has
 * gone silent. Runs when TEST_DATABASE_URL is set, because the database inside this
 * process does neither.
 */

const USUAL = structuredClone(PATIENCE);

/** A door in front of the database. While it is stuck, everything said on either side of it is lost. */
class Door {
  stuck = false;
  private readonly server: Server;
  private readonly sockets = new Set<Socket>();

  constructor(to: URL) {
    this.server = createServer((near) => {
      const far = dial(Number(to.port || 5432), to.hostname);
      for (const [one, other] of [[near, far], [far, near]]) {
        this.sockets.add(one);
        one.on("data", (data) => void (this.stuck || other.write(data)));
        one.on("error", () => {});
        one.on("close", () => other.destroy());
      }
    });
  }

  async open(): Promise<number> {
    await new Promise<void>((resolve) => this.server.listen(0, "127.0.0.1", resolve));
    return (this.server.address() as AddressInfo).port;
  }

  async close(): Promise<void> {
    for (const socket of this.sockets) socket.destroy();
    await new Promise((resolve) => this.server.close(resolve));
  }
}

/** With how long it took, in ms. */
async function timed<T>(call: Promise<T>): Promise<[T, number]> {
  const started = performance.now();
  return [await call, performance.now() - started];
}

describe.skipIf(!process.env.TEST_DATABASE_URL)("a database that keeps everybody waiting", () => {
  let server: TestServer;
  let api: Client;

  beforeAll(async () => {
    const short = { lock: 0.5, statement: 0.7 };
    Object.assign(PATIENCE, { connect: 1, queue: 1, reading: short, changing: short, query: 1, cancel: 0.5, health: 0.5 });
    vi.spyOn(logOutput, "write").mockImplementation(() => {});
    server = await startServer();
    ({ api } = await openShop(server.db));
  });
  afterAll(async () => {
    await server.close();
    Object.assign(PATIENCE, USUAL);
    vi.restoreAllMocks();
  });

  it("gets a 503 for whoever reads what is held, and serves the others meanwhile", async () => {
    let let_go = () => {};
    const held = new Promise<void>((resolve) => (let_go = resolve));
    let locked = () => {};
    const isLocked = new Promise<void>((resolve) => (locked = resolve));
    const holding = server.db.transaction(async (tx) => {
      await tx.execute(sql`lock table quotes in access exclusive mode`);
      locked();
      await held;
    });
    await isLocked;
    try {
      let waiting = 30;
      const reads = Array.from({ length: waiting }, () => timed(api.get("/quotes").finally(() => (waiting -= 1))));
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect((await nobody.get("/health")).status).toBe(200);
      expect(waiting, "it did not stand in line behind them").toBeGreaterThan(0);
      for (const [answer, took] of await Promise.all(reads)) {
        const { detail } = expectProblem(answer, 503, "database-unavailable");
        expect(detail).toBe("The database is not answering right now.");
        expect(answer.headers.get("retry-after")).toBe("5");
        expect(took).toBeLessThan(4_000);
      }
      // Its connections are free again, although the table is still held.
      expect((await api.get("/items")).status).toBe(200);
    } finally {
      let_go();
      await holding;
    }
    expect((await api.get("/quotes")).status).toBe(200);
  });

  it("is not waited for when it says nothing at all, and is asked again once it talks", async () => {
    const own = process.env.DATABASE_URL!;
    const door = new Door(new URL(own));
    const address = new URL(own);
    address.host = `127.0.0.1:${await door.open()}`;
    setEnv({ DATABASE_URL: address.href });
    try {
      const order = await handIn(api, "12 QO120");
      door.stuck = true;
      const [reading, tookToRead] = await timed(api.get("/quotes"));
      expectProblem(reading, 503, "database-unavailable");
      expect(tookToRead).toBeLessThan(4_000);
      const [writing, tookToWrite] = await timed(api.post(`/orders/${order.id}/approve`));
      expectProblem(writing, 503, "database-unavailable");
      expect(tookToWrite).toBeLessThan(4_000);
      const [health, tookToSay] = await timed(nobody.get("/health"));
      expectProblem(health, 503, "database-unavailable");
      expect(tookToSay).toBeLessThan(2_000);

      door.stuck = false;
      expect((await api.get("/quotes")).status).toBe(200);
      expect((await nobody.get("/health")).status).toBe(200);
      expect((await api.post(`/orders/${order.id}/approve`)).status).toBe(201);
    } finally {
      setEnv({ DATABASE_URL: own });
      await door.close();
    }
  });
});
