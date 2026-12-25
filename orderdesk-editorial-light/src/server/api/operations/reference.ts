import { operation } from "@/server/http/operation";

/** The description of all the others. It is built from them, so it is imported only when asked for. */
export const getOpenApi = operation({
  id: "getOpenApi",
  method: "GET",
  path: "/openapi.json",
  tag: "Setup",
  summary: "This reference as an OpenAPI 3.1 document",
  description: "Made from the same definitions the server checks requests with. Load it into an API client or a code generator.",
  access: "open",
  quiet: true,
  reply: { status: 200, description: "The document", mediaTypes: ["application/json"] },
  run: async () => {
    const { openApiText } = await import("@/server/api/openapi");
    return {
      file: { content: openApiText(), type: "application/json" },
      headers: { "Cache-Control": "public, max-age=300" },
    };
  },
});
