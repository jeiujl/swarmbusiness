import { readdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

/** Finds the route file for an address the way Next does, and calls the function in it. */

const ROOT = path.join(process.cwd(), "src/app/api/v1");

interface RouteFile {
  /** "/orders/[orderId]/approve" */
  path: string;
  file: string;
  pattern: RegExp;
  names: string[];
}

/** Next prefers a fixed name over a parameter, and either over a catch-all. */
const rank = (route: string) =>
  route.split("/").map((part) => (part.startsWith("[...") ? "2" : part.startsWith("[") ? "1" : "0")).join("");

export const ROUTE_FILES: RouteFile[] = readdirSync(ROOT, { recursive: true, encoding: "utf8" })
  .filter((file) => path.basename(file) === "route.ts")
  .map((file) => {
    const route = `/${path.dirname(file).split(path.sep).join("/")}`;
    const names = [...route.matchAll(/\[(?:\.{3})?(\w+)\]/g)].map((match) => match[1]);
    const pattern = route
      .replace(/[.]/g, (dot, at: number) => (route[at - 1] === "[" || route[at - 1] === "." ? dot : "\\."))
      .replace(/\[\.{3}\w+\]/g, "(.+)")
      .replace(/\[\w+\]/g, "([^/]+)");
    return { path: route, file: path.join(ROOT, file), pattern: new RegExp(`^${pattern}$`), names };
  })
  .sort((a, b) => rank(a.path).localeCompare(rank(b.path)));

type Handler = (
  request: Request,
  context: { params: Promise<Record<string, string | string[]>> },
) => Promise<Response>;

export const loadRoute = (file: string): Promise<Record<string, Handler>> =>
  import(/* @vite-ignore */ pathToFileURL(file).href);

export const canBeRead = (address: string): boolean => {
  try {
    decodeURIComponent(address);
    return true;
  } catch {
    return false;
  }
};

export async function callRoute(request: Request): Promise<Response> {
  const pathname = new URL(request.url).pathname.replace(/^\/api\/v1/, "");
  // As the rule in next.config.ts does.
  if (!canBeRead(pathname)) {
    const { file } = ROUTE_FILES.find(({ path: route }) => route === "/[...path]")!;
    return (await loadRoute(file))[request.method](request, { params: Promise.resolve({ path: ["unreadable"] }) });
  }
  for (const { file, pattern, names, path: route } of ROUTE_FILES) {
    const found = pattern.exec(pathname);
    if (!found) continue;
    const params = Object.fromEntries(
      names.map((name, i) => {
        const parts = found[i + 1].split("/").map(decodeURIComponent);
        return [name, route.includes(`[...${name}]`) ? parts : parts[0]];
      }),
    );
    const handlers = await loadRoute(file);
    return handlers[request.method](request, { params: Promise.resolve(params) });
  }
  throw new Error(`No route file answers ${pathname}`);
}
