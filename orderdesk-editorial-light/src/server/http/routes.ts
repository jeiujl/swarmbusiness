import { ApiProblem } from "@/server/http/problem";
import type { Method, Operation } from "@/server/http/operation";
import { newId } from "@/server/ids";

/** Turns definitions into the functions Next looks for in a route file. */

const METHODS: Method[] = ["GET", "POST", "PUT", "PATCH", "DELETE"];

export type RouteHandler = (
  request: Request,
  context: { params: Promise<Record<string, string | string[] | undefined>> },
) => Promise<Response>;

/**
 * The parameters of a path such as "/items/{itemId}", out of the address itself. Next has
 * decoded the ones it hands over, and an id may have a percent sign in it, so doing it once
 * more would look for another one.
 */
function paramsIn(address: string, path: string): Record<string, string> {
  const names = path.split("/").slice(1);
  const parts = new URL(address).pathname.replace(/\/$/, "").split("/").slice(-names.length);
  return Object.fromEntries(
    names.flatMap((name, i) => {
      if (!name.startsWith("{")) return [];
      try {
        return [[name.slice(1, -1), decodeURIComponent(parts[i])]];
      } catch {
        return [[name.slice(1, -1), ""]];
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
        ? async (request) => operation.answer(request, paramsIn(request.url, operation.path))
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
