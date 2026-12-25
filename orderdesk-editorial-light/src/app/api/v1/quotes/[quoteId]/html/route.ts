import { getQuoteHtml } from "@/server/api/operations/quotes";
import { routes } from "@/server/http/routes";

export const runtime = "nodejs";
export const maxDuration = 30;
export const { GET, POST, PUT, PATCH, DELETE, OPTIONS } = routes(getQuoteHtml);
