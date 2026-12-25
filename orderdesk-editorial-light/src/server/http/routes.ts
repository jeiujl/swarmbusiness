import { ApiProblem } from "@/server/http/problem";
import type { Method, Operation } from "@/server/http/operation";
import { newId } from "@/server/ids";

/** Turns definitions into the functions Next looks for in a route file. */

const METHODS: Method[] = ["GET", "POST", "PUT", "PATCH", "DELETE"];

type Params = Record<string, string | string[] | undefined>;
export type RouteHandler = (
  request: Request,
  context: { params: Promise<Params> },
) => Promise<Response>;

/** Next hands over path parameters still encoded, and nothing at all when the path has none. */
function decoded(params: Params | undefined): Record<string, string> {
  return Object.fromEntries(
    Object.entries(params ?? {}).map(([name, value]) => {
      const text = Array.isArray(value) ? value.join("/") : (value ?? "");
      try {
        return [name, decodeURIComponent(text)];
      } catch {
        return [name, ""];
      }
    }),
  );
}

export function routes(...operations: Operation[]): Record<Method | "OPTIONS", RouteHandler> {
  const byMethod = new Map(operations.map((operation) => [operation.method, operation]));
  const allowed = METHODS.filter((method) => byMethod.has(method));
  const allow = [...allowed, ...(byMethod.has("GET") ? ["HEAD"] : []), "OPTIONS"].join(", ");

  const handlers = METHODS.map((method): [Method, RouteHandler] => {
    const operation = byMethod.get(method);
    return [
      method,
      operation
        ? async (request, context) => operation.answer(request, decoded(await context.params))
        : async () =>
            new ApiProblem("method-not-allowed", `This address answers ${allowed.join(", ")}.`, {
              headers: { Allow: allow },
            }).toResponse(newId("req")),
    ];
  });

  return {
    ...(Object.fromEntries(handlers) as Record<Method, RouteHandler>),
    OPTIONS: async () => new Response(null, { status: 204, headers: { Allow: allow } }),
  };
}
