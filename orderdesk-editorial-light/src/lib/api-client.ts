"use client";

import { useEffect, useMemo } from "react";
import { create } from "zustand";
import { tryAgain } from "@/lib/offline";
import { useDesk, versionsOnFile } from "@/lib/store";
import type { Quote } from "@/lib/types";
import type { ServerStatus } from "@/server/api/schemas";

/**
 * The browser's side of the OrderDesk API, on this same address.
 *
 * Everything on the desk works without a server. These calls add what only a
 * server can do, and they need a key that someone saved in Connections. It is
 * kept in this browser and sent nowhere else.
 */

export type ServerFeature =
  /** Send the quote from the company's own address. */
  | "email"
  /** Read text out of a photo or a scan. */
  | "transcribe"
  /** Hand approved quotes straight to the ERP. */
  | "erp";

export interface ApiStatus {
  /** A key is saved in this browser and the server accepted it. */
  connected: boolean;
  features: Record<ServerFeature, boolean>;
}

const CONNECTION = {
  email: "outbound-email",
  transcribe: "transcription",
  erp: "erp",
} as const satisfies Record<ServerFeature, string>;

/** Something the server said no to, in words that can be shown as they are. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly code: string | null = null,
    readonly status: number | null = null,
    /** The next free quote number, when somebody else has the one that was sent. */
    readonly nextId: string | null = null,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const OFF = "This needs a connected server. Set it up in Connections.";
const SILENT = "The server did not answer. Check the connection and try again.";

/* ------------------------------------------------------------------ */
/* The key and what it opens                                           */
/* ------------------------------------------------------------------ */

const STORED_AS = "orderdesk-api-key";

interface ServerLink {
  key: string | null;
  checking: boolean;
  /** What the server last said about itself, and about the key when it took it. */
  status: ServerStatus | null;
  /** Why the key was turned down, or why there is no status at all. */
  problem: ApiError | null;
}

/** For the Connections page. Other screens ask useApiStatus. */
export const useServerLink = create<ServerLink>(() => ({
  key: null,
  checking: false,
  status: null,
  problem: null,
}));

const { getState, setState } = useServerLink;

/** The status, and what was wrong with the key or the server. */
async function askStatus(key: string | null): Promise<Pick<ServerLink, "status" | "problem">> {
  try {
    return { status: await call<ServerStatus>("/status", { key }), problem: null };
  } catch (error) {
    const problem = error instanceof ApiError ? error : new ApiError(SILENT);
    // A key that is turned down says nothing about the server. Ask again as a stranger.
    const status = key && problem.status === 401 ? (await askStatus(null)).status : null;
    return { status, problem };
  }
}

let latest = 0;

/** Asks the server what it can do, with the key when there is one. */
export async function checkServer(): Promise<void> {
  const turn = (latest += 1);
  setState({ checking: true });
  const found = await askStatus(getState().key);
  if (turn === latest) setState({ checking: false, ...found });
}

/** Until the server has looked at the new key, all that is still known is the server itself. */
const changeKey = (key: string | null) =>
  setState(({ status }) => ({ key, status: status && { ...status, access: null }, problem: null }));

export async function saveKey(key: string): Promise<void> {
  const wanted = key.trim() || null;
  try {
    if (wanted) localStorage.setItem(STORED_AS, wanted);
    else localStorage.removeItem(STORED_AS);
  } catch {
    // Private windows can refuse to store. The key then lasts until the page is closed.
  }
  changeKey(wanted);
  await checkServer();
}

export const forgetKey = (): Promise<void> => saveKey("");

/** Gets a key to a fresh copy of the demo and saves it. Only while the server has no database. */
export async function openSandbox(): Promise<void> {
  const { key } = await call<{ key: string }>("/sandbox/key", { method: "POST" });
  await saveKey(key);
}

const readKey = (): string | null => {
  try {
    return localStorage.getItem(STORED_AS);
  } catch {
    return null;
  }
};

let awake = false;

/** Picks up the saved key, once per page load, and follows changes made in other tabs. */
export function wakeServerLink(): void {
  if (awake) return;
  awake = true;
  setState({ key: readKey() });
  if (getState().key) void checkServer();
  window.addEventListener("storage", (event) => {
    if (event.key !== STORED_AS && event.key !== null) return;
    changeKey(readKey());
    void checkServer();
  });
}

const can = (status: ServerStatus | null, feature: ServerFeature): boolean =>
  status?.access?.key.scopes.includes("write") === true &&
  status.connections?.some((c) => c.id === CONNECTION[feature] && c.ready) === true;

/** What the server can do for this browser right now. */
export function useApiStatus(): ApiStatus {
  useEffect(wakeServerLink, []);
  const status = useServerLink((link) => link.status);
  return useMemo(
    () => ({
      connected: status?.access != null,
      features: { email: can(status, "email"), transcribe: can(status, "transcribe"), erp: can(status, "erp") },
    }),
    [status],
  );
}

/* ------------------------------------------------------------------ */
/* Calling it                                                          */
/* ------------------------------------------------------------------ */

interface Call {
  /** POST when there is something to send, GET when there is not. */
  method?: string;
  key?: string | null;
  json?: unknown;
  form?: FormData;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

async function call<T>(
  path: string,
  { method, key, json, form, headers, timeoutMs = 45_000 }: Call = {},
): Promise<T> {
  const sends = json !== undefined || form !== undefined;
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      method: method ?? (sends ? "POST" : "GET"),
      headers: {
        ...(key ? { Authorization: `Bearer ${key}` } : {}),
        ...(json === undefined ? {} : { "Content-Type": "application/json" }),
        ...headers,
      },
      body: form ?? (json === undefined ? undefined : JSON.stringify(json)),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new ApiError(tryAgain(SILENT));
  }
  const body: unknown = await response.json().catch(() => null);
  if (response.ok) return body as T;
  const { detail, code, nextId } = (body ?? {}) as { detail?: string; code?: string; nextId?: string };
  const message = detail ?? `The server answered ${response.status}.`;
  throw new ApiError(message, code ?? null, response.status, nextId ?? null);
}

/** A call that counts as the work of whoever is signed in on the desk, when the server knows them. */
async function send<T>(path: string, options: Omit<Call, "key">): Promise<T> {
  const { key, status } = getState();
  if (!key || !status?.access) throw new ApiError(OFF);
  const { person, people } = status.access;
  const { personId } = useDesk.getState();
  const named = !person && people.some(({ id }) => id === personId);
  try {
    return await call<T>(path, {
      ...options,
      key,
      headers: { ...options.headers, ...(named ? { "OrderDesk-Person": personId } : {}) },
    });
  } catch (error) {
    // Revoked or expired since it was checked. The screens should know as well.
    if (error instanceof ApiError && error.status === 401) void checkServer();
    throw error;
  }
}

/** Unlike crypto.randomUUID, this also works on a server in the office without https. */
export const newRepeatKey = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");

/** One key per message until it is out, so that trying again never sends it twice. */
const unsent = new Map<string, string>();

const pathOf = ({ id }: Quote) => `/quotes/${encodeURIComponent(id)}`;

/** The part of a stored quote that the screens act on. */
interface OnFile {
  revisions: { revision: number }[];
  /** Orders that may be in the ERP and should not be, in sentences for the person who has to look there. */
  warnings?: string[];
  /** Null once a newer revision is on file. */
  erp?: { status: string; lastError: string | null } | null;
}

/**
 * Puts a quote on file, and before it every earlier version that the server does
 * not have, so that what a customer holds can be looked up there as well. One of
 * those that is refused is left out, because this one does not wait for it.
 */
async function handIn(quote: Quote, options: Pick<Call, "timeoutMs"> = {}): Promise<OnFile> {
  if (quote.revision > 1) {
    const there = await send<OnFile>(pathOf(quote), options).catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 404) return null;
      throw error;
    });
    const newest = there?.revisions.at(-1)?.revision ?? 0;
    for (const version of versionsOnFile(useDesk.getState(), quote)) {
      if (version.revision <= newest || version.revision >= quote.revision) continue;
      await send("/quotes", { json: version, ...options }).catch(() => {});
    }
  }
  return send<OnFile>("/quotes", { json: quote, ...options });
}

/** Emails a quote from the company's address. The server keeps a copy of the quote first. */
export async function sendQuote(
  quote: Quote,
  { to, subject, text }: { to: string[]; subject: string; text: string },
): Promise<void> {
  const mail = {
    to,
    revision: quote.revision,
    ...(subject.trim() ? { subject } : {}),
    ...(text.trim() ? { message: text } : {}),
  };
  const same = JSON.stringify([quote.id, mail]);
  const key = unsent.get(same) ?? newRepeatKey();
  unsent.set(same, key);
  await handIn(quote);
  await send(`${pathOf(quote)}/send`, { json: mail, headers: { "Idempotency-Key": key } });
  unsent.delete(same);
}

/** The words on a photo or a scan, exactly as they stand there. */
export async function transcribe(file: File): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  const { text } = await send<{ text: string }>("/transcribe", { form, timeoutMs: 125_000 });
  return text;
}

/**
 * Hands a quote to the ERP. Each revision goes over once, however often this is
 * called, so after a failure it is safe to try again. warn hears what somebody
 * has to look up in the ERP, whether the quote got there or not.
 */
export async function releaseToErp(quote: Quote, warn: (warnings: string[]) => void): Promise<void> {
  let { warnings = [] } = await handIn(quote);
  try {
    const after = await send<OnFile>(`${pathOf(quote)}/release`, { json: { revision: quote.revision } });
    warnings = after.warnings ?? [];
    if (after.erp?.status === "delivered") return;
    throw new ApiError(
      after.erp
        ? `${after.erp.lastError ?? "The ERP has not answered yet."} The server keeps trying.`
        : "A newer revision replaced it on the way.",
    );
  } finally {
    if (warnings.length > 0) warn(warnings);
  }
}

/**
 * Tells the server that a quote is lost, so that it stops handing it to the ERP.
 * The answer is what somebody has to look up there. Null when the server does
 * not have this quote, or has somebody else's under its number.
 */
export async function reportLost(quote: Quote): Promise<string[] | null> {
  const soon = { timeoutMs: 10_000 };
  try {
    await send(pathOf(quote), soon);
    const { warnings = [] } = await handIn(quote, soon);
    return warnings;
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.code === "quote-number-taken")) return null;
    throw error;
  }
}

/** Whether quotes can go from this browser to the ERP by themselves. */
export const sendsToErp = (): boolean => can(getState().status, "erp");
