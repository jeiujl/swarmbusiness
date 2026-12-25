import { ApiProblem } from "@/server/http/problem";
import { newId } from "@/server/ids";

export const runtime = "nodejs";

/** Addresses that do not exist answer like every other error here, not with a web page. */
const nothingHere = async () =>
  new ApiProblem("not-found", "There is no such address. GET /api/v1/openapi.json lists them all.").toResponse(
    newId("req"),
  );

export {
  nothingHere as GET,
  nothingHere as POST,
  nothingHere as PUT,
  nothingHere as PATCH,
  nothingHere as DELETE,
  nothingHere as OPTIONS,
};
