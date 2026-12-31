import { openApiDocument } from "@/server/api/openapi";

/**
 * Whatever a test gets back has to be something the document names for that call,
 * so that a program written after the document never meets a surprise.
 */

interface Call {
  responses: Record<string, { description: string }>;
}

let calls: { path: string; pattern: RegExp; methods: Record<string, Call> }[] | null = null;

/** A fixed name goes before a parameter, as with the routes. */
const allCalls = () =>
  (calls ??= Object.entries((openApiDocument() as unknown as { paths: Record<string, Record<string, Call>> }).paths)
    .map(([path, methods]) => ({
      path,
      pattern: new RegExp(`^${path.replaceAll(".", "\\.").replace(/\{\w+\}/g, "[^/]+")}$`),
      methods,
    }))
    .sort((a, b) => Number(a.path.includes("{")) - Number(b.path.includes("{"))));

export function expectDocumented(method: string, address: string, status: number, body: unknown): void {
  const [path] = address.split("?");
  const found = allCalls().find(({ pattern }) => pattern.test(path));
  const call = found?.methods[method.toLowerCase()];
  if (!call) return;
  const code = status >= 400 && typeof body === "object" && body !== null && "code" in body ? String(body.code) : null;
  const named = call.responses[String(status)]?.description;
  if (named !== undefined && (code === null || named.includes(`\`${code}\``))) return;
  throw new Error(`${method} ${found!.path} answered ${status} ${code ?? ""}, which the document does not name for it.`);
}
