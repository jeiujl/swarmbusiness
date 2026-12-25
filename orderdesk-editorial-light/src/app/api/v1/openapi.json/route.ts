import { getOpenApi } from "@/server/api/operations/reference";
import { routes } from "@/server/http/routes";

export const runtime = "nodejs";
export const maxDuration = 15;
export const { GET, POST, PUT, PATCH, DELETE, OPTIONS } = routes(getOpenApi);
