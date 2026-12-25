import { getCustomers, putCustomers } from "@/server/api/operations/catalog";
import { routes } from "@/server/http/routes";

export const runtime = "nodejs";
export const maxDuration = 60;
export const { GET, POST, PUT, PATCH, DELETE, OPTIONS } = routes(getCustomers, putCustomers);
