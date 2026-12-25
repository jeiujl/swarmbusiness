import { deliver, deliverByGet } from "@/server/api/operations/setup";
import { routes } from "@/server/http/routes";

export const runtime = "nodejs";
export const maxDuration = 60;
export const { GET, POST, PUT, PATCH, DELETE, OPTIONS } = routes(deliver, deliverByGet);
