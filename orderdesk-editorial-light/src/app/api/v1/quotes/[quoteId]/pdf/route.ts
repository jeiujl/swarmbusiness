import { getQuotePdf } from "@/server/api/operations/quotes";
import { routes } from "@/server/http/routes";

export const runtime = "nodejs";
export const maxDuration = 60;
export const { GET, POST, PUT, PATCH, DELETE, OPTIONS } = routes(getQuotePdf);
