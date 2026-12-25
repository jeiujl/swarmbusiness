import { z } from "zod";

/**
 * Every setting the server reads, checked once. Nothing else looks at
 * process.env for these, so this file and .env.example are the whole list.
 *
 * All of them are optional. With none set, the server runs on a sandbox
 * database and keeps its hands off the outside world.
 */

const secret = (minimum: number) =>
  z.string().min(minimum, {
    error: `is too short. Use at least ${minimum} characters: openssl rand -hex 32 makes a good one.`,
  });

const HTTP = /^https?:\/\/[^\s/?#]+/i;
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?([/?#]|$)/i;

const webAddress = z
  .string()
  .regex(HTTP, { error: "is not a web address. It should start with https://", abort: true })
  .refine(
    (url) => url.toLowerCase().startsWith("https://") || LOCAL.test(url),
    "has to start with https://. Plain http is only accepted for this machine.",
  );

const wholeNumber = (min: number, max: number, fallback: number) =>
  z
    .string()
    .regex(/^\d+$/, "is not a whole number")
    .transform(Number)
    .refine((n) => n >= min && n <= max, `has to be between ${min} and ${max}`)
    .default(fallback);

const isTimeZone = (zone: string): boolean => {
  try {
    return Boolean(new Intl.DateTimeFormat("en-US", { timeZone: zone }));
  } catch {
    return false;
  }
};

const Settings = z.object({
  DATABASE_URL: z
    .string()
    .regex(/^postgres(ql)?:\/\/\S+$/, "is not a Postgres address. It should start with postgres://")
    .optional(),
  DATABASE_POOL_MAX: wholeNumber(1, 200, 5),
  ORDERDESK_SANDBOX_DIR: z.string().optional(),

  RESEND_API_KEY: z.string().startsWith("re_", "should start with re_").optional(),
  QUOTE_FROM_EMAIL: z
    .string()
    .regex(/^(?:[^<>]+<)?[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+>?$/, "is not an email address")
    .optional(),
  RESEND_WEBHOOK_SECRET: z
    .string()
    .regex(/^whsec_[A-Za-z0-9+/]+=*$/, "should be the signing secret that starts with whsec_")
    .optional(),
  RESEND_API_URL: webAddress.default("https://api.resend.com"),

  ERP_WEBHOOK_URL: webAddress.optional(),
  ERP_WEBHOOK_SECRET: secret(16).optional(),

  ANTHROPIC_API_KEY: z.string().optional(),
  ORDERDESK_TRANSCRIBE_MODEL: z.string().optional(),
  ANTHROPIC_BASE_URL: webAddress.optional(),

  CRON_SECRET: secret(16).optional(),
  ORDERDESK_TIMEZONE: z
    .string()
    .refine(isTimeZone, "is not a time zone name. Use one like America/Chicago.")
    .default("America/Chicago"),
  API_RATE_LIMIT_PER_MINUTE: wholeNumber(10, 100_000, 300),
});

export type Env = z.output<typeof Settings> & {
  /** Running with `next start` or on a host, as opposed to `next dev` and tests. */
  production: boolean;
};
export type SettingName = keyof typeof Settings.shape;

export const SETTING_NAMES = Object.keys(Settings.shape) as SettingName[];

/** A setting is there but cannot be right. The message is for the person who set it. */
export class EnvironmentError extends Error {
  constructor(readonly problems: string[]) {
    super(`The server's settings need attention:\n${problems.map((p) => `  ${p}`).join("\n")}`);
    this.name = "EnvironmentError";
  }
}

/** Blank counts as not set, so a copied .env.example works before it is filled in. */
export function readEnv(source: Record<string, string | undefined>): Env {
  const given = Object.fromEntries(
    SETTING_NAMES.flatMap((name) => {
      const value = source[name]?.trim();
      return value ? [[name, value]] : [];
    }),
  );
  const read = Settings.safeParse(given);
  if (!read.success) {
    throw new EnvironmentError(
      read.error.issues.map((issue) => `${issue.path.join(".")} ${issue.message}`),
    );
  }
  return { ...read.data, production: source.NODE_ENV === "production" };
}

let cached: Env | null = null;

export const env = (): Env => (cached ??= readEnv(process.env));

/** For tests that change the settings while running. */
export const forgetEnv = (): void => void (cached = null);

/* ------------------------------------------------------------------ */
/* What the settings add up to                                         */
/* ------------------------------------------------------------------ */

export const CONNECTIONS = [
  "database",
  "inbound-email",
  "outbound-email",
  "erp",
  "transcription",
  "scheduler",
] as const;
export type ConnectionId = (typeof CONNECTIONS)[number];

/** The settings each connection cannot do without. */
export const NEEDS: Record<ConnectionId, SettingName[]> = {
  database: ["DATABASE_URL"],
  "inbound-email": ["RESEND_API_KEY", "RESEND_WEBHOOK_SECRET"],
  "outbound-email": ["RESEND_API_KEY", "QUOTE_FROM_EMAIL"],
  erp: ["ERP_WEBHOOK_URL", "ERP_WEBHOOK_SECRET"],
  transcription: ["ANTHROPIC_API_KEY", "ORDERDESK_TRANSCRIBE_MODEL"],
  scheduler: ["CRON_SECRET"],
};

/**
 * The settings still missing before a connection works.
 *
 * On a live site without a database, anyone can open a sandbox. So nothing that
 * reaches the outside world, or costs money, is switched on until there is one.
 */
export function missingFor(id: ConnectionId, settings: Env = env()): SettingName[] {
  const openToAnyone = settings.production && !settings.DATABASE_URL;
  const needs = openToAnyone && id !== "database" ? ["DATABASE_URL" as const, ...NEEDS[id]] : NEEDS[id];
  return needs.filter((name) => !settings[name]);
}

/** Connections that somebody started to set up and did not finish. */
export const halfDone = (settings: Env = env()): { id: ConnectionId; missing: SettingName[] }[] =>
  CONNECTIONS.flatMap((id) => {
    const missing = missingFor(id, settings);
    // A setting that two connections share says nothing about which one was meant.
    const own = NEEDS[id].filter((name) => CONNECTIONS.every((other) => other === id || !NEEDS[other].includes(name)));
    return missing.length > 0 && own.some((name) => settings[name]) ? [{ id, missing }] : [];
  });
