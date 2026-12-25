import * as catalog from "@/server/api/operations/catalog";
import * as orders from "@/server/api/operations/orders";
import * as quotes from "@/server/api/operations/quotes";
import * as reference from "@/server/api/operations/reference";
import * as requests from "@/server/api/operations/requests";
import * as setup from "@/server/api/operations/setup";
import type { Operation } from "@/server/http/operation";

/**
 * Every call there is, in the order of the reference. A test holds this list
 * against the route files, so neither can have one the other lacks.
 */
export const OPERATIONS: Operation[] = [requests, orders, quotes, catalog, setup, reference].flatMap(
  (group) => Object.values(group),
);
