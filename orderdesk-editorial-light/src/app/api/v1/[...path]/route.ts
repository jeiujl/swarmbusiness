import { ApiProblem } from "@/server/http/problem";
import { newId } from "@/server/ids";

export const runtime = "nodejs";

function whatIsWrong(address: string): ApiProblem {
  try {
    decodeURIComponent(address);
  } catch {
    const words = "The address has a percent sign that stands for no character. Write a percent sign itself as %25.";
    return new ApiProblem("malformed-request", words);
  }
  return new ApiProblem("not-found", "There is no such address. GET /api/v1/openapi.json lists them all.");
}

/**
 * Addresses that do not exist answer like every other error here, not with a web page.
 * Those that cannot be read are sent here by next.config.ts.
 */
const nothingHere = async (request: Request) =>
  whatIsWrong(new URL(request.url).pathname).toResponse(newId("req"));

export {
  nothingHere as GET,
  nothingHere as POST,
  nothingHere as PUT,
  nothingHere as PATCH,
  nothingHere as DELETE,
  nothingHere as OPTIONS,
};
