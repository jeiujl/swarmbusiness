import { getDocuments, postDocument } from "@/server/api/operations/requests";
import { routes } from "@/server/http/routes";

export const runtime = "nodejs";
export const maxDuration = 120;
export const { GET, POST, PUT, PATCH, DELETE, OPTIONS } = routes(getDocuments, postDocument);
