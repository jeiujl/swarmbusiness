import { inboundEmail } from "@/server/api/operations/setup";
import { routes } from "@/server/http/routes";

export const runtime = "nodejs";
export const maxDuration = 120;
export const { GET, POST, PUT, PATCH, DELETE, OPTIONS } = routes(inboundEmail);
