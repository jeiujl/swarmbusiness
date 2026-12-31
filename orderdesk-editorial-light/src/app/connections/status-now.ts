import { connection } from "next/server";
import type { ServerStatus } from "@/server/api/schemas";
import { env, EnvironmentError } from "@/server/env";
import { openStatus } from "@/server/services/status";

/** Sent along with a page, so that it says how things stand from the first moment. */
export async function statusNow(): Promise<ServerStatus | null> {
  await connection();
  try {
    return openStatus({ sandbox: !env().DATABASE_URL, now: new Date() });
  } catch (error) {
    // Settings that make no sense. The page asks for itself, and shows what the server answers.
    if (error instanceof EnvironmentError) return null;
    throw error;
  }
}
