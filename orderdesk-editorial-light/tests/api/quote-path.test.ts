import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BREAKER, CAPACITOR, HARLAN, MANAGER, REP, SCARCE_CAPACITOR, WIRE } from "./support/book";
import {
  expectProblem,
  handIn,
  openShop,
  quoteFor,
  startServer,
  type Client,
  type OrderBody,
  type PageBody,
  type QuoteBody,
  type Shop,
  type TestServer,
} from "./support/server";

let server: TestServer;
let shop: Shop;
let api: Client;

beforeAll(async () => {
  server = await startServer();
  shop = await openShop(server.db);
  api = shop.api;
});
afterAll(() => server.close());

const text = (bytes: unknown) => new TextDecoder().decode(bytes as Uint8Array);

describe("from a request to a released quote", () => {
  let order: OrderBody;
  let quote: QuoteBody;

  it("reads a request into an order for the right account", async () => {
    const answer = await api.post<OrderBody>("/documents", {
      text: "12 QO120\n4 QO230\n2 22964158",
      subject: "Parts for the Loomis job",
      from: { name: "Nell Harlan", email: "nell@harlanmech.example" },
    });
    expect(answer.status).toBe(201);
    order = answer.body;
    expect(answer.headers.get("location")).toBe(`/api/v1/orders/${order.id}`);
    expect(order).toMatchObject({
      status: "open",
      quoteId: null,
      document: { title: "Parts for the Loomis job", from: { email: "nell@harlanmech.example" } },
      customer: { id: HARLAN.id, chosen: false },
      totals: { lines: 3 },
    });
    expect(order.lines.map((line) => [line.sku?.id, line.qty])).toEqual([
      [BREAKER.id, 12],
      ["SQD-QO230", 4],
      [WIRE.id, 2],
    ]);
  });

  it("lists it, and finds it again by document and by order", async () => {
    const list = await api.get<PageBody<{ id: string; orderId: string; status: string }>>("/documents");
    expect(list.body.data[0]).toMatchObject({ id: order.document.id, orderId: order.id, status: "open" });
    const document = await api.get(`/documents/${order.document.id}`);
    expect(document.body).toMatchObject({ orderId: order.id, document: { text: "12 QO120\n4 QO230\n2 22964158" } });
    const again = await api.get<OrderBody>(`/orders/${order.id}`);
    expect(again.body).toEqual(order);
  });

  it("points out a price under the floor", async () => {
    const changed = await api.patch<OrderBody>(`/orders/${order.id}/lines/L1`, { price: 7, qty: 24 });
    const [line] = changed.body.lines;
    expect(line).toMatchObject({ qty: 24, unitPrice: 7, price: { floorPrice: 8 }, ready: false });
    expect(line.issues.map((issue) => issue.code)).toContain("below-floor");
    expect(changed.body).toMatchObject({ readiness: { kind: "fixes", count: 1 }, label: "1 fix" });
  });

  it("asks a manager, and nobody else can say yes", async () => {
    const rep = api.for(REP.id);
    const asked = await rep.post<OrderBody>(`/orders/${order.id}/exceptions`, {
      lineId: "L1",
      price: 7,
      reason: "They have a written quote from across town.",
    });
    expect(asked.status).toBe(201);
    expect(asked.body.readiness).toEqual({ kind: "waiting", lineIds: ["L1"] });
    const refused = expectProblem(await api.post(`/orders/${order.id}/approve`), 409, "order-not-ready");
    expect(refused).toMatchObject({ readiness: { kind: "waiting", lineIds: ["L1"] }, nextStep: asked.body.nextStep });

    const queue = await api.get<PageBody<{ id: string; askedBy: string }>>("/exceptions");
    expect(queue.body.data).toHaveLength(1);
    const [{ id, askedBy }] = queue.body.data;
    expect(askedBy).toBe(REP.name);

    expectProblem(await rep.post(`/exceptions/${id}/answer`, { approved: true }), 403, "manager-required");
    expectProblem(await api.post(`/exceptions/${id}/answer`, { approved: true }), 403, "manager-required");

    const answered = await api.for(MANAGER.id).post<OrderBody>(`/exceptions/${id}/answer`, {
      approved: true,
      granted: 7.25,
      note: "Once.",
    });
    expect(answered.status).toBe(200);
    expect(answered.body.lines[0].unitPrice).toBe(7.25);
    expect(answered.body.readiness.kind).not.toBe("waiting");
    expectProblem(
      await api.for(MANAGER.id).post(`/exceptions/${id}/answer`, { approved: false }),
      409,
      "exception-answered",
    );
    const empty = await api.get<PageBody<unknown>>("/exceptions");
    expect(empty.body.data).toEqual([]);
  });

  it("approves it into a quote under the next number", async () => {
    const answer = await api.for(REP.id).post<QuoteBody>(`/orders/${order.id}/approve`);
    expect(answer.status).toBe(201);
    quote = answer.body;
    expect(quote.quote.id).toBe("Q-5001");
    expect(answer.headers.get("location")).toBe("/api/v1/quotes/Q-5001");
    expect(quote).toMatchObject({
      status: "open",
      orderId: order.id,
      revisions: [{ revision: 1 }],
      quote: {
        revision: 1,
        customer: { id: HARLAN.id },
        approval: { by: REP.name },
        events: [{ kind: "approved", by: REP.name }],
      },
    });
    const [line] = quote.quote.lines;
    expect(line).toMatchObject({
      qty: 24,
      unitPrice: 7.25,
      extended: 174,
      exception: { approvedBy: MANAGER.name },
    });
    const { subtotal, freight, tax, total } = quote.quote.totals;
    expect(total).toBeCloseTo(subtotal + freight + tax, 2);
  });

  it("closes the order, which then stays as it was", async () => {
    const closed = await api.get<OrderBody>(`/orders/${order.id}`);
    expect(closed.body).toMatchObject({ status: "approved", quoteId: "Q-5001", nextStep: "Approved" });
    expectProblem(await api.patch(`/orders/${order.id}/lines/L1`, { qty: 1 }), 409, "order-approved");
    expectProblem(await api.patch(`/orders/${order.id}`, { customerId: null }), 409, "order-approved");
    expectProblem(await api.post(`/orders/${order.id}/approve`), 409, "order-approved");

    await api.put("/items", { items: [{ id: BREAKER.id, cost: 60 }] });
    const after = await api.get<OrderBody>(`/orders/${order.id}`);
    expect(after.body.lines).toEqual(closed.body.lines);
    await api.put("/items", { items: [{ id: BREAKER.id, cost: BREAKER.cost }] });
  });

  it("gives the quote out as a PDF, a page and an ERP file", async () => {
    const pdf = await api.get(`/quotes/${quote.quote.id}/pdf`);
    expect(pdf.headers.get("content-type")).toBe("application/pdf");
    expect(pdf.headers.get("content-disposition")).toMatch(/^attachment; filename="Q-5001 Harlan Mechanical\.pdf"/);
    expect(text(pdf.body).slice(0, 5)).toBe("%PDF-");

    const page = await api.get(`/quotes/${quote.quote.id}/html`);
    const words = text(page.body).replace(/<style>[^]*?<\/style>/g, "").replace(/<[^>]*>/g, " ");
    expect(words).toContain("Harlan Mechanical");
    expect(words).toContain("Rock River Supply");
    // What a customer sees says nothing about cost, margin or who allowed what.
    expect(words).not.toContain(MANAGER.name);
    expect(words).not.toMatch(/margin|cost/i);

    const erp = await api.get("/quotes/erp?ids=Q-5001&layout=generic");
    expect(erp.headers.get("content-type")).toMatch(/^text\/csv/);
    expect(text(erp.body)).toContain("Q-5001");
    expect(text(erp.body)).toContain(BREAKER.id);
  });

  it("keeps track of what happens to it", async () => {
    const sent = await api.post<QuoteBody>(`/quotes/Q-5001/events`, { kind: "sent" });
    expect(sent.body.status).toBe("sent");
    const lost = await api.post<QuoteBody>(`/quotes/Q-5001/events`, { kind: "lost", note: "Price." });
    expect(lost.body.status).toBe("lost");
    expect(lost.body.quote.events.map((event) => event.kind)).toEqual(["approved", "sent", "lost"]);
    const list = await api.get<PageBody<{ id: string }>>("/quotes?status=lost");
    expect(list.body.data.map((q) => q.id)).toEqual(["Q-5001"]);
  });

  it("files a revision under the same number and keeps the first one", async () => {
    expectProblem(await api.post("/orders/ord_nothing/revise"), 404, "not-found");
    const reopened = await api.post<OrderBody>(`/orders/${order.id}/revise`);
    expect(reopened.body).toMatchObject({ status: "open", quoteId: "Q-5001" });
    expectProblem(await api.post(`/orders/${order.id}/revise`), 409, "order-open");

    await api.patch(`/orders/${order.id}/lines/L2`, { removed: true });
    const answer = await api.post<QuoteBody>(`/orders/${order.id}/approve`);
    expect(answer.body).toMatchObject({ status: "open", inHand: 1, quote: { id: "Q-5001", revision: 2 } });
    expect(answer.body.quote.lines.map((line) => line.skuId)).toEqual([BREAKER.id, WIRE.id]);
    expect(answer.body.quote.events.map((event) => event.kind)).toEqual(["approved", "sent", "lost", "revised"]);

    const first = await api.get<QuoteBody>("/quotes/Q-5001?revision=1");
    expect(first.body.quote).toMatchObject({ revision: 1, totals: quote.quote.totals });
    expect(first.body.quote.lines).toEqual(quote.quote.lines);
    expectProblem(await api.get("/quotes/Q-5001?revision=3"), 404, "not-found");
  });

  it("wrote every step down", async () => {
    const log = await api.get<PageBody<{ action: string; by: string }>>(`/audit-log?targetId=${order.id}`);
    expect(log.body.data.map((change) => change.action).reverse()).toEqual([
      "order.line-changed",
      "order.approved",
      "order.reopened",
      "order.line-changed",
      "order.approved",
    ]);
    expect(log.body.data[3].by).toBe(REP.name);

    const story = await api.get<PageBody<{ action: string; by: string }>>(`/audit-log?orderId=${order.id}`);
    expect(story.body.data.map((change) => [change.action, change.by]).reverse().slice(0, 5)).toEqual([
      ["document.received", "Test key"],
      ["order.line-changed", "Test key"],
      ["exception.asked", REP.name],
      ["exception.approved", MANAGER.name],
      ["order.approved", REP.name],
    ]);
    expect(story.body.data.map((change) => change.action)).toContain("quote.sent");
  });
});

describe("working on an order", () => {
  it("accepts what is recommended: the substitute for an item that is out, and the floor for a price under it", async () => {
    const order = await handIn(api, "3 97F9895\n12 QO120");
    expect(order.lines[0]).toMatchObject({ sku: { id: SCARCE_CAPACITOR.id }, ready: false });
    await api.patch(`/orders/${order.id}/lines/L2`, { price: 7 });

    const swapped = await api.post<OrderBody>(`/orders/${order.id}/lines/L1/accept`);
    expect(swapped.body.lines[0]).toMatchObject({ sku: { id: CAPACITOR.id }, ready: true, approved: true });
    expect(swapped.body.lines[0].substituted).not.toBeNull();
    const held = await api.post<OrderBody>(`/orders/${order.id}/lines/L2/accept`);
    expect(held.body.lines[1]).toMatchObject({ ready: true, approved: true });
    expect(held.body.lines[1].unitPrice).toBeGreaterThanOrEqual(held.body.lines[1].price!.floorPrice);
    expect(held.body.readiness).toEqual({ kind: "ready" });

    // Once more changes nothing.
    const again = await api.post<OrderBody>(`/orders/${order.id}/lines/L2/accept`);
    expect(again.body.lines).toEqual(held.body.lines);
  });

  it("does not pretend to accept a line that matches nothing, and lists it on the quote as not quoted", async () => {
    const order = await handIn(api, "12 QO120\n5 ZZT-99913-Q");
    expect(order.lines[1]).toMatchObject({ sku: null, ready: false });
    expect(order.readiness).toEqual({ kind: "partial", lineIds: ["L2"], toAsk: 0 });
    const refused = expectProblem(await api.post(`/orders/${order.id}/lines/L2/accept`), 422, "validation-failed");
    expect(refused.errors).toEqual([{ path: "lineId", message: "Pick an item for the line first" }]);

    const filed = await api.post<QuoteBody>(`/orders/${order.id}/approve`);
    expect(filed.body.quote.lines.map((line) => line.skuId)).toEqual([BREAKER.id]);
    expect(filed.body.quote.notQuoted).toEqual([{ text: "5 ZZT-99913-Q", reason: expect.any(String) }]);
  });

  it("names the lines a quote goes out without before it is approved, and on the quote", async () => {
    const order = await handIn(api, "3 TRCFD455\n2 97F9895\n12 QO120");
    const line = `/orders/${order.id}/lines/L1`;
    const item = order.lines[0].sku!.id;
    expect(order.readiness).toEqual({ kind: "fixes", count: 1, waiting: [], without: [] });

    // Somebody says that it is not one of ours, whatever it was read as.
    const said = await api.patch<OrderBody>(line, { notCarried: true });
    expect(said.body.lines[0].sku).toBeNull();
    expect(said.body.readiness).toEqual({ kind: "fixes", count: 1, waiting: [], without: ["L1"] });
    expect(said.body.nextStep).toBe("Accept 1 fix and approve without line 1");
    expectProblem(await api.post(`${line}/accept`), 422, "validation-failed");
    const both = expectProblem(await api.patch(line, { notCarried: true, skuId: item }), 422, "validation-failed");
    expect(both.errors).toEqual([{ path: "notCarried", message: "A line that you do not carry has no item. Send notCarried by itself" }]);

    const back = await api.patch<OrderBody>(line, { notCarried: null });
    expect(back.body.lines[0].sku?.id).toBe(item);
    expect(back.body.readiness).toMatchObject({ kind: "fixes", without: [] });

    await api.patch(line, { notCarried: true });
    const filed = await api.post<QuoteBody>(`/orders/${order.id}/approve`);
    expect(filed.body.quote.lines).toHaveLength(2);
    expect(filed.body.quote.notQuoted).toEqual([{ text: "3 TRCFD455", reason: "Not in our catalog, sourcing" }]);
  });

  it("goes back to the recommended price when nobody allowed a lower one", async () => {
    const order = await handIn(api, "3 QO120");
    await api.patch(`/orders/${order.id}/lines/L1`, { price: 5 });
    const { body } = await api.post<QuoteBody>(`/orders/${order.id}/approve`);
    expect(body.quote.lines[0].unitPrice).toBe(10);
  });

  it("changes the account and works everything out again", async () => {
    const order = await handIn(api, "10 QO120");
    expect(order.customer.id).toBeNull();
    const set = await api.patch<OrderBody>(`/orders/${order.id}`, { customerId: "C-200" });
    expect(set.body.customer).toMatchObject({ id: "C-200", chosen: true });
    expect(set.body.totals.tax).toBe(0); // Oxbow is tax exempt.
    const back = await api.patch<OrderBody>(`/orders/${order.id}`, { detect: true });
    expect(back.body.customer).toMatchObject({ id: null, chosen: false });
    expectProblem(await api.patch(`/orders/${order.id}`, { customerId: "C-999" }), 422, "validation-failed");
  });

  it("swaps an item for a part that is bought in, and back", async () => {
    const order = await handIn(api, "3 QO120");
    const line = `/orders/${order.id}/lines/L1`;
    const sourced = {
      mpn: "QO120GFI",
      brand: "Square D",
      description: "Breaker, ground fault",
      category: "breakers",
      uom: "EA",
      vendor: "Midwest Electric",
      cost: 50,
      leadDays: 4,
    };
    const bought = await api.patch<OrderBody>(line, { sourced });
    expect(bought.body.lines[0]).toMatchObject({ sourced: { vendor: "Midwest Electric" }, sku: { mpn: "QO120GFI" } });
    const carried = await api.patch<OrderBody>(line, { skuId: "SQD-QO230" });
    expect(carried.body.lines[0]).toMatchObject({ sourced: null, sku: { id: "SQD-QO230" } });
    expectProblem(await api.patch(line, { skuId: BREAKER.id, sourced }), 422, "validation-failed");
    expectProblem(await api.patch(line, { skuId: "NOT-HERE" }), 422, "validation-failed");
    const asRead = await api.patch<OrderBody>(line, { skuId: null });
    expect(asRead.body.lines[0].sku?.id).toBe(BREAKER.id);
  });

  it("takes back the price that was agreed for another item", async () => {
    const order = await handIn(api, "3 QO120");
    await api.post(`/orders/${order.id}/exceptions`, { lineId: "L1", price: 7, reason: "Match" });
    const other = await api.patch<OrderBody>(`/orders/${order.id}/lines/L1`, { skuId: "SQD-QO230" });
    expect(other.body.lines[0].unitPrice).toBeGreaterThan(14);
    expect(other.body.readiness.kind).not.toBe("waiting");
    const waiting = await api.get<PageBody<unknown>>("/exceptions");
    expect(waiting.body.data).toEqual([]);
  });

  it("does not bother a manager with a price that clears the floor", async () => {
    const order = await handIn(api, "3 QO120");
    const refused = expectProblem(
      await api.post(`/orders/${order.id}/exceptions`, { lineId: "L1", price: 9, reason: "Match" }),
      409,
      "exception-not-needed",
    );
    expect(refused.floorPrice).toBe(8);
  });

  it("grants a manager's own ask at once", async () => {
    const order = await handIn(api, "3 QO120");
    const asked = await api.for(MANAGER.id).post<OrderBody>(`/orders/${order.id}/exceptions`, {
      lineId: "L1",
      price: 7,
      reason: "Match",
    });
    expect(asked.body.lines[0].unitPrice).toBe(7);
    expect(asked.body.readiness.kind).not.toBe("waiting");
  });

  it("names the lines when asked about one that is not there", async () => {
    const order = await handIn(api, "3 QO120\n1 QO230");
    const problem = expectProblem(await api.patch(`/orders/${order.id}/lines/L9`, { qty: 1 }), 404, "not-found");
    expect(problem.detail).toContain("L1, L2");
  });

  it("has the contractor ask for whoever approved, and for nobody when a program did", async () => {
    const pageOf = async ({ quote }: QuoteBody) =>
      text((await api.get(`/quotes/${quote.id}/html`)).body).replace(/<[^>]*>|\s+/g, " ").replace(/ +/g, " ");

    const byRep = await quoteFor(api.for(REP.id));
    expect(await pageOf(byRep)).toContain(`ask for ${REP.name.split(" ")[0]}`);

    const byProgram = await quoteFor(api);
    expect(byProgram.quote).toMatchObject({ approval: { by: "" }, events: [{ kind: "approved", by: "Test key" }] });
    expect(await pageOf(byProgram)).not.toMatch(/Test key|ask for/);
  });

  it("closes what needs no quote, says who did and why, and opens it again as it was", async () => {
    const rep = api.for(REP.id);
    const { id, document } = await handIn(api, "12 QO120\n2 22964158");
    await api.patch(`/orders/${id}/lines/L1`, { qty: 9 });
    await rep.post(`/orders/${id}/exceptions`, { lineId: "L1", price: 1, reason: "Asked for it" });
    const listed = async (status: string) =>
      (await api.get<PageBody<{ id: string }>>(`/documents?status=${status}`)).body.data.map((row) => row.id);
    const waiting = async () =>
      (await api.get<PageBody<{ orderId: string }>>("/exceptions")).body.data.map((row) => row.orderId);
    expect(await listed("open")).toContain(document.id);
    expect(await waiting()).toContain(id);

    const reason = "The same as on Tuesday.";
    const closed = await rep.post<OrderBody>(`/orders/${id}/close`, { reason });
    expect(closed.status).toBe(200);
    expect(closed.body).toMatchObject({
      status: "closed",
      label: "Closed",
      nextStep: "Closed",
      closed: { by: REP.name, reason },
      quoteId: null,
    });
    expect(await listed("open")).not.toContain(document.id);
    expect(await listed("closed")).toEqual([document.id]);
    expect(await waiting()).not.toContain(id);

    const told = expectProblem(await api.patch(`/orders/${id}/lines/L1`, { qty: 1 }), 409, "order-closed");
    expect(told.detail).toBe(`${REP.name} closed this order: ${reason}`);
    expectProblem(await api.post(`/orders/${id}/approve`), 409, "order-closed");
    expectProblem(await api.post(`/orders/${id}/close`, { reason }), 409, "order-closed");

    const again = await api.post<OrderBody>(`/orders/${id}/revise`);
    expect(again.body).toMatchObject({ status: "open", closed: null, readiness: { kind: "waiting" } });
    expect(again.body.lines[0].qty).toBe(9);
    expectProblem(await api.post(`/orders/${id}/revise`), 409, "order-open");
  });

  it("does not close an order that has its quote", async () => {
    const { orderId } = await quoteFor(api);
    expectProblem(await api.post(`/orders/${orderId}/close`, { reason: "Too late" }), 409, "order-approved");
  });

  it("lets go of an item that has left the catalog", async () => {
    const order = await handIn(api, "3 QO120");
    await api.put("/items", {
      items: [{ ...BREAKER, id: "TMP-1", mpn: "TMP1", aliases: [], subs: [], replaces: [] }],
    });
    await api.patch(`/orders/${order.id}/lines/L1`, { skuId: "TMP-1", price: 9.5 });
    const gone = await api.delete("/items/TMP-1");
    expect(gone.status).toBe(204);
    const after = await api.get<OrderBody>(`/orders/${order.id}`);
    expect(after.body.lines[0].sku?.id).toBe(BREAKER.id);
    expect(after.body.lines[0].unitPrice).not.toBe(9.5);
  });
});
