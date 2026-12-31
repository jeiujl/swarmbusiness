import { z } from "zod";
import { hmacSha256 } from "@/server/crypto";
import { env } from "@/server/env";
import { KB } from "@/server/http/body";
import { ApiProblem } from "@/server/http/problem";
import { call, isPassing, jsonOf, NobodyKnows, quoted } from "@/server/outbound/http";

/**
 * The hand-off to the ERP: one signed POST per quote revision.
 *
 * OrderDesk-Signature: t=1768225320,v1=<hex>, where the hex is HMAC-SHA256 with
 * ERP_WEBHOOK_SECRET over the timestamp, a dot and the exact body. A receiver
 * that checks it and refuses old timestamps knows the order came from here and
 * is not a copy. docs/api.md shows how in three languages.
 */

export const signature = (secret: string, timestamp: number, body: string): string =>
  `t=${timestamp},v1=${hmacSha256(secret, `${timestamp}.${body}`, "hex")}`;

export type Handoff =
  | { kind: "delivered"; status: number; reference: string | null }
  /** Not now, or no: the same body will get the same answer. unsure where the ERP may have the order all the same. */
  | { kind: "later" | "refused"; status: number | null; error: string; unsure: boolean };

/** An ERP may answer with its own order number. A number too long to be exact here is another number. */
const Accepted = z.object({ reference: z.union([z.string().max(200), z.number().refine((n) => Math.abs(n) <= Number.MAX_SAFE_INTEGER)]) });

export async function handOff(delivery: { id: string; event: string; body: string }): Promise<Handoff> {
  const { ERP_WEBHOOK_URL, ERP_WEBHOOK_SECRET } = env();
  const timestamp = Math.floor(Date.now() / 1000);
  try {
    const answer = await call({
      service: "The ERP",
      url: ERP_WEBHOOK_URL!,
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "OrderDesk",
        "OrderDesk-Event": delivery.event,
        // The same for every try, so a receiver can tell a repeat from a new order.
        "OrderDesk-Delivery": delivery.id,
        "OrderDesk-Signature": signature(ERP_WEBHOOK_SECRET!, timestamp, delivery.body),
      },
      body: delivery.body,
      timeoutMs: 10_000,
      maxBytes: 64 * KB,
      statusIsEnough: true,
    });
    const { status, unsure } = answer;
    if (status >= 200 && status < 300) {
      const accepted = Accepted.safeParse(jsonOf(answer));
      return { kind: "delivered", status, reference: (accepted.success && quoted(String(accepted.data.reference))) || null };
    }
    return { kind: isPassing(status) ? "later" : "refused", status, error: `The ERP answered ${status}.`, unsure };
  } catch (error) {
    if (error instanceof ApiProblem && error.code === "service-unreachable") {
      return { kind: "later", status: null, error: error.detail, unsure: error instanceof NobodyKnows };
    }
    throw error;
  }
}
