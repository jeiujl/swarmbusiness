import { getItem, deleteItem } from "@/server/api/operations/catalog";
import { routes } from "@/server/http/routes";

export const runtime = "nodejs";
export const maxDuration = 30;
export const { GET, POST, PUT, PATCH, DELETE, OPTIONS } = routes(getItem, deleteItem);
