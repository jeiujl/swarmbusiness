import type { AgentResponse } from "@/lib/agent/types";

// STUB: no model connected. The thread carries on with its built-in answers.
export async function POST() {
  return Response.json({ ok: true, steps: null } satisfies AgentResponse);
}
