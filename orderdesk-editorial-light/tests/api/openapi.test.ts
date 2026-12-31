import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { z } from "zod";
import { DEMO_BOOK } from "@/lib/book";
import { OPERATIONS } from "@/server/api/operations";
import { openApiDocument, openApiText } from "@/server/api/openapi";
import { inTransaction } from "@/server/db/client";
import { SCOPES } from "@/server/domain";
import type { Operation } from "@/server/http/operation";
import { PROBLEMS, type ProblemCode } from "@/server/http/problem";
import { newId } from "@/server/ids";
import { createKey } from "@/server/services/keys";
import { createDemoOrganization } from "@/server/services/organizations";
import { ROUTE_FILES } from "./support/routes";
import {
  call,
  clientWith,
  expectProblem,
  nobody,
  startServer,
  type Answer,
  type Client,
  type OrderBody,
  type PageBody,
  type QuoteBody,
  type TestServer,
} from "./support/server";

type Node = { [key: string]: Node } & { [key: string]: unknown };
const document = openApiDocument() as unknown as Node;
const named = (operation: Operation) => `${operation.method} ${operation.path}`;

describe("the OpenAPI document", () => {
  it("is served as it is generated, to anyone", async () => {
    const server = await startServer();
    try {
      const answer = await nobody.get<Node>("/openapi.json");
      expect(answer.status).toBe(200);
      expect(answer.headers.get("content-type")).toContain("application/json");
      expect(answer.body).toEqual(JSON.parse(openApiText()));
      expect(answer.body.openapi).toMatch(/^3\.1\./);
    } finally {
      await server.close();
    }
  });

  it("points only at things that are in it", () => {
    const refs: string[] = [];
    JSON.stringify(document, (key, value) => {
      if (key === "$ref") refs.push(value as string);
      return value;
    });
    expect(refs.length).toBeGreaterThan(100);
    for (const ref of new Set(refs)) {
      const found = ref
        .replace(/^#\//, "")
        .split("/")
        .reduce<Node | undefined>((at, key) => at?.[key] as Node | undefined, document);
      expect(found, ref).toBeDefined();
    }
  });

  it("describes every call once, with its parameters, its answers and what can go wrong", () => {
    const ids = OPERATIONS.map((operation) => operation.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const operation of OPERATIONS) {
      const described = document.paths[operation.path][operation.method.toLowerCase()];
      expect(described.operationId, named(operation)).toBe(operation.id);
      expect(described.summary, named(operation)).toMatch(/^[A-Z].*[^.]$/);
      expect(described.description, named(operation)).toMatch(/^\w[^]{20,}\.$/);

      const parameters = (described.parameters as unknown as { name?: string; in?: string; required?: boolean }[]).filter(
        (p) => p.in === "path",
      );
      const inPath = [...operation.path.matchAll(/\{(\w+)\}/g)].map(([, name]) => name);
      expect(parameters.map((p) => p.name).sort(), named(operation)).toEqual(inPath.sort());
      expect(parameters.every((p) => p.required), named(operation)).toBe(true);

      const statuses = Object.keys(described.responses);
      expect(statuses, named(operation)).toContain(String(operation.reply.status));
      expect(statuses, named(operation)).toContain("500");
      for (const code of operation.problems) {
        const { status } = PROBLEMS[code];
        expect(String(described.responses[String(status)].description), named(operation)).toContain(`\`${code}\``);
      }
    }
  });

  it("tells what the calls that can answer it do about a quote that is not there or a price that needs a manager", () => {
    const codesOf = (id: string) => OPERATIONS.find((operation) => operation.id === id)!.problems;
    expect(codesOf("getErpFile")).toContain("not-found");
    for (const id of ["storeQuote", "saveItems", "saveCustomers"]) expect(codesOf(id), id).toContain("manager-required");
  });

  it("says how a line that is only to be checked is settled", () => {
    const { description } = OPERATIONS.find(({ id }) => id === "decideLine")!;
    expect(description).toContain("approved: true");
    expect(description).toContain("another skuId or qty");
  });

  it("has a route for every call, and a call for every route", () => {
    const routes = readdirSync(path.resolve("src/app/api/v1"), { recursive: true, encoding: "utf8" })
      .filter((file) => file.endsWith("route.ts"))
      .map((file) => `/${path.dirname(file)}`.replace(/\[(\w+)\]/g, "{$1}"))
      .filter((route) => route !== "/[...path]");
    expect(routes.sort()).toEqual([...new Set(OPERATIONS.map((operation) => operation.path))].sort());
    expect(ROUTE_FILES.length).toBe(routes.length + 1);
  });

  it("runs every route in Node, with a time limit of its own", () => {
    for (const { file, path: route } of ROUTE_FILES) {
      const source = readFileSync(file, "utf8");
      expect(source, file).toMatch(/export const runtime = "nodejs";/);
      if (route !== "/[...path]") expect(source, file).toMatch(/export const maxDuration = \d+;/);
    }
  });

  it("refuses unknown fields wherever a caller sends something", () => {
    for (const operation of OPERATIONS) {
      if (operation.access === "signed") continue; // The mail service adds fields of its own.
      for (const [type, { schema }] of Object.entries(operation.body?.content ?? {})) {
        if (type === "text/csv") continue;
        const read = schema.safeParse({ surprise: 1 });
        const codes = read.error?.issues.map((issue) => issue.code) ?? [];
        expect(codes, named(operation)).toContain("unrecognized_keys");
      }
    }
  });

  it("holds only patterns that every tool can read", () => {
    // Python and Java stumble over \\p{...} unless a flag is set, and a generated client does not set it.
    const patterns = [...openApiText().matchAll(/"pattern":"((?:[^"\\]|\\.)*)"/g)].map(([, pattern]) => pattern);
    expect(patterns.length).toBeGreaterThan(5);
    expect(patterns.filter((pattern) => pattern.includes("p{"))).toEqual([]);
  });

  it("is written in the words the screens use", () => {
    const words: string[] = [];
    JSON.stringify(document, (key, value) => {
      if (["description", "summary", "title"].includes(key) && typeof value === "string") words.push(value);
      return value;
    });
    expect(words.length).toBeGreaterThan(200);
    for (const text of words) expect(text).not.toMatch(/stand-in|smart|magic|seamless|\bAI\b|\u2014|!/i);
  });
});

/* ------------------------------------------------------------------ */
/* The examples                                                        */
/* ------------------------------------------------------------------ */

describe("the examples", () => {
  const withBody = OPERATIONS.filter((operation) => operation.body && operation.access !== "signed");
  const examples = withBody.flatMap((operation) =>
    Object.entries(operation.body!.content).flatMap(([type, { schema, example }]) =>
      type === "multipart/form-data" ? [] : [{ operation, type, schema, example }],
    ),
  );

  it("are there for every call that takes a body, and fit its schema", () => {
    expect(examples.length).toBeGreaterThan(12);
    for (const { operation, schema, example } of examples) {
      expect(example, named(operation)).toBeDefined();
      expect((schema as z.ZodType).safeParse(example).error?.issues, named(operation)).toBeUndefined();
    }
  });

  describe("on a fresh copy of the demo", () => {
    let server: TestServer;
    let api: Client;
    beforeAll(async () => {
      server = await startServer();
      const { token } = await inTransaction(server.db, async (tx) => {
        const id = newId("org");
        await createDemoOrganization(tx, id, new Date());
        return createKey(tx, id, { name: "Examples", scopes: [...SCOPES] }, { createdBy: "Tests", sandbox: true });
      });
      api = clientWith(token);
    });
    afterAll(() => server.close());

    /** Sends the example of a call, to these ids. */
    const send = <T>(id: string, ids: Record<string, string> = {}, client = api, type = "application/json"): Promise<Answer<T>> => {
      const operation = OPERATIONS.find((one) => one.id === id)!;
      const address = operation.path.replace(/\{(\w+)\}/g, (_, name: string) => encodeURIComponent(ids[name]));
      const { example } = operation.body!.content[type];
      done.add(`${id} ${type}`);
      return call(operation.method, address, type === "application/json" ? example : (example as string), {
        Authorization: `Bearer ${client.key}`,
        "Content-Type": type,
        ...(client === manager ? { "OrderDesk-Person": "dale" } : {}),
      });
    };
    const done = new Set<string>();
    let manager: Client;

    it("take a request all the way to a quote", async () => {
      manager = api.for("dale");
      const reading = await send<OrderBody>("parse");
      expect(reading.status).toBe(200);
      expect(reading.body.customer).toMatchObject({ id: "C-1042", name: "Dorsey Mechanical" });
      expect(reading.body.lines.map((line) => [line.qty, line.sku?.id, line.ready])).toEqual([
        [12, "SQD-QO120", true],
        [6, "PKD-TRCFD455", true],
        [4, "EME-EK-163S", false],
        [2, "SWR-THHN-12-STR-BLK-500", true],
      ]);

      const filed = await send<OrderBody>("createDocument");
      expect(filed.status).toBe(201);
      const orderId = filed.body.id;
      const accepted = await api.post<OrderBody>(`/orders/${orderId}/lines/L3/accept`);
      expect(accepted.body.lines[2].sku?.id).toBe("SPO-C-163-S");
      expect(accepted.body.readiness).toEqual({ kind: "ready" });
      expect((await send<OrderBody>("decideLine", { orderId, lineId: "L1" })).body.lines[0].qty).toBe(24);
      const asked = await send<OrderBody>("askForPrice", { orderId });
      expect(asked.status).toBe(201);
      expect(asked.body.readiness.kind).toBe("waiting");
      const answered = await send<OrderBody>("answerPrice", { exceptionId: asked.body.exceptions[0].id }, manager);
      expect(answered.body.lines[0].unitPrice).toBe(7.4);
      const approved = await api.post<QuoteBody>(`/orders/${orderId}/approve`);
      expect(approved.status).toBe(201);
      const won = await send<QuoteBody>("addQuoteEvent", { quoteId: approved.body.quote.id });
      expect(won.body).toMatchObject({ status: "won" });

      const other = await send<OrderBody>("createDocument");
      const moved = await send<OrderBody>("changeOrder", { orderId: other.body.id });
      expect(moved.body.customer).toMatchObject({ id: "C-1057", chosen: true });
      expect(moved.body.result.header).toMatchObject({ delivery: "will-call", po: { value: "88341", span: null } });
      expect((await send<OrderBody>("closeOrder", { orderId: other.body.id })).body.status).toBe("closed");
    });

    it("keep the catalog, the accounts and the desk up to date", async () => {
      expect((await send("saveItems")).body).toMatchObject({ added: 1, changed: 1 });
      expect((await send("saveItems", {}, api, "text/csv")).body).toMatchObject({ added: 0, changed: 2, leftOut: 0 });
      expect((await send("saveCustomers")).body).toEqual({ added: 1, changed: 1, unchanged: 0 });
      expect((await send<PageBody<unknown>>("saveMarginRules")).status).toBe(200);
      expect((await send("createKey")).status).toBe(201);
      expect((await send("changeOrganization")).body).toMatchObject({ name: "Pecatonica Supply Co.", brand: { accent: "#1f4e79" } });
      expect((await send<PageBody<unknown>>("savePeople")).body.data).toHaveLength(5);
      expect((await send("storeQuote")).status).toBe(201);
      expect((await send("storeQuote")).status).toBe(200);
    });

    it("say what is wrong with the headers of any call, and the document names it", async () => {
      const wrong: [Record<string, string>, number, ProblemCode][] = [
        [{ Authorization: "Basic eDp5" }, 401, "key-missing"],
        [{ Authorization: "Bearer od_live_nothing" }, 401, "key-invalid"],
        [{ "OrderDesk-Person": "nobody" }, 422, "validation-failed"],
      ];
      const withKey = OPERATIONS.filter(({ access }) => !["open", "signed", "scheduler"].includes(access));
      expect(withKey.length).toBeGreaterThan(40);
      for (const { method, path: address, repeatable, needs } of withKey) {
        // What is not connected here says so first.
        const cases = repeatable && !needs ? [...wrong, [{ "Idempotency-Key": "two words" }, 400, "malformed-request"] as const] : wrong;
        for (const [headers, status, code] of cases) {
          const answer = await call(method, address.replace(/\{\w+\}/g, "x"), undefined, { Authorization: `Bearer ${api.key}`, ...headers });
          expectProblem(answer, status, code);
        }
      }
    });

    it("find what they ask for", async () => {
      for (const operation of OPERATIONS) {
        const { query, params } = operation;
        const q = (query?.shape.q as z.ZodType | undefined)?.meta()?.example;
        if (q) {
          const { body } = await api.get<PageBody<unknown>>(`${operation.path}?q=${encodeURIComponent(String(q))}`);
          expect(body.data.length, `${named(operation)} ${String(q)}`).toBeGreaterThan(0);
        }
        for (const [name, schema] of Object.entries(params?.shape ?? {})) {
          const example = (schema as z.ZodType).meta()?.example;
          if (operation.method === "GET" && example && !["quoteId", "lineId"].includes(name)) {
            expect((await api.get(operation.path.replace(`{${name}}`, String(example)))).status, named(operation)).toBe(200);
          }
        }
      }
      expect(DEMO_BOOK.skus.length).toBeGreaterThan(100);
    });

    it("have all been tried, but for the two that need another service", () => {
      const untried = examples.map(({ operation, type }) => `${operation.id} ${type}`).filter((one) => !done.has(one));
      expect(untried.sort()).toEqual(["releaseQuote application/json", "sendQuote application/json"]);
    });
  });
});
