import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { z } from "zod";
import { PLANS, type PlanId } from "@/content/pricing";

/*
 * The waitlist, apart from HTTP. The route validates and counts tries; a
 * `SignupStore` keeps the address. To move to a database, write another store
 * and return it from `signupStore`. Nothing else has to change.
 */

const planIds = PLANS.map((p) => p.id) as [PlanId, ...PlanId[]];

/**
 * Only the address can fail. Everything else is a nice-to-have, so a mangled
 * referral code or an unknown source is dropped rather than costing a sign-up.
 */
export const signupInput = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  source: z.string().trim().regex(/^[a-z0-9-]{1,40}$/i).optional().catch(undefined),
  ref: z.string().trim().regex(/^[\w-]{1,40}$/).optional().catch(undefined),
  plan: z.enum(planIds).optional().catch(undefined),
  billing: z.enum(["monthly", "yearly"]).optional().catch(undefined),
  /** Hidden from people. Whoever fills it in is a script. */
  website: z.string().optional().catch("unreadable"),
});

export type Signup = Omit<z.infer<typeof signupInput>, "website"> & {
  /** ISO time of the first sign-up. */
  at: string;
};

export interface SignupStore {
  /** Safe to call twice with the same address. Throws if the address could not be kept. */
  add(signup: Signup): Promise<void>;
}

/** Where sign-ups go, or null when nothing is connected and the page has to say so. */
export function signupStore(): SignupStore | null {
  const { WAITLIST_WEBHOOK_URL, WAITLIST_FILE, NODE_ENV } = process.env;
  if (WAITLIST_WEBHOOK_URL) return webhookStore(WAITLIST_WEBHOOK_URL);
  if (WAITLIST_FILE) return fileStore(WAITLIST_FILE);
  if (NODE_ENV === "development") return fileStore(join(/* turbopackIgnore: true */ process.cwd(), ".data", "waitlist.json"));
  return null;
}

/** Hands each sign-up to a form service, a CRM or an automation. */
export function webhookStore(url: string): SignupStore {
  return {
    async add(signup) {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(signup),
        signal: AbortSignal.timeout(4000),
      });
      if (!res.ok) throw new Error(`The waitlist webhook answered ${res.status}`);
    },
  };
}

/** One write at a time, so two sign-ups in the same moment can't overwrite each other. */
let queue: Promise<unknown> = Promise.resolve();

export function fileStore(path: string): SignupStore {
  async function read(): Promise<Signup[]> {
    try {
      return JSON.parse(await readFile(path, "utf8")) as Signup[];
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw error;
    }
  }

  async function write(signup: Signup) {
    const list = await read();
    const known = list.find((s) => s.email === signup.email);
    // Signing up again never moves anyone back. It can only change the plan they had in mind.
    const next = known
      ? list.map((s) => (s === known ? { ...s, plan: signup.plan ?? s.plan, billing: signup.billing ?? s.billing } : s))
      : [...list, signup];
    await mkdir(dirname(path), { recursive: true });
    // Written beside the real file and moved into place, so a crash can't leave half a list.
    const draft = `${path}.${process.pid}.tmp`;
    await writeFile(draft, `${JSON.stringify(next, null, 2)}\n`, { mode: 0o600 });
    await rename(draft, path);
  }

  return {
    add(signup) {
      const turn = queue.then(() => write(signup));
      queue = turn.catch(() => undefined);
      return turn;
    },
  };
}

/* ------------------------------------------------------------------- tries */

const WINDOW = 10 * 60_000;
const TRIES = 10;

/** Tries per client, held in memory only. Each server instance keeps its own count. */
const tries = new Map<string, { n: number; until: number }>();

/** Seconds to wait before trying again, or 0 to go ahead. */
export function waitFor(client: string, now = Date.now()): number {
  if (tries.size > 5000) for (const [key, t] of tries) if (t.until <= now) tries.delete(key);
  const seen = tries.get(client);
  if (!seen || seen.until <= now) {
    tries.set(client, { n: 1, until: now + WINDOW });
    return 0;
  }
  seen.n += 1;
  return seen.n > TRIES ? Math.ceil((seen.until - now) / 1000) : 0;
}
