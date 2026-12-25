import { create } from "zustand";
import { inWords, learnFrom, readAnswer, type Answer } from "@/components/connections/answer";
import type { ApiCall } from "@/components/connections/calls";
import {
  NO_FLAWS,
  prepare,
  UNTOUCHED,
  type Draft,
  type Flaws,
  type Known,
  type Outgoing,
} from "@/components/connections/request";
import { ApiError, checkServer, newRepeatKey, openSandbox, useServerLink } from "@/lib/api-client";

/** The console on the Connections page: what is filled in, what came back, and what that teaches. */

/** One order from the contractor's email to the ERP's import file. */
export const WALK = [
  { id: "parse", label: "Read a request" },
  { id: "createDocument", label: "File it" },
  { id: "acceptLine", label: "Accept the fix" },
  { id: "approveOrder", label: "Approve the order" },
  { id: "getQuotePdf", label: "Get the PDF" },
  { id: "getErpFile", label: "Get the ERP file" },
] as const;

export type Outcome =
  | { kind: "answer"; answer: Answer; words: string | null }
  /** Nothing came back, and why. */
  | { kind: "nothing"; why: string };

interface ConsoleState {
  /** The call on show. */
  callId: string;
  drafts: Record<string, Draft>;
  flaws: Record<string, Flaws>;
  outcomes: Record<string, Outcome>;
  known: Known;
  /** The call that is on its way. */
  running: string | null;
  /** All six are being run, one after the other. */
  walking: boolean;
  /** The request stays as tall as the tallest of the six, so that running them does not move the page. */
  steady: boolean;
}

export const useConsole = create<ConsoleState>(() => ({
  callId: WALK[0].id,
  drafts: {},
  flaws: {},
  outcomes: {},
  known: {},
  running: null,
  walking: false,
  steady: false,
}));

const { getState, setState } = useConsole;

// Another key opens another desk, where none of these ids exist.
useServerLink.subscribe(({ key }, before) => {
  if (key !== before.key) setState({ known: {}, outcomes: {}, flaws: {} });
});

/** The first two calls take the same message, so what is typed for one stands for both. */
const draftKey = (callId: string): string => (callId === "createDocument" ? "parse" : callId);

export const draftFor = (drafts: ConsoleState["drafts"], callId: string): Draft =>
  drafts[draftKey(callId)] ?? UNTOUCHED;

export const showCall = (callId: string): void => setState({ callId, steady: false });

export function changeDraft(callId: string, change: Partial<Draft>): void {
  setState(({ drafts, flaws }) => ({
    drafts: { ...drafts, [draftKey(callId)]: { ...draftFor(drafts, callId), ...change } },
    // What was wrong is being put right. Sending looks again.
    flaws: { ...flaws, [callId]: NO_FLAWS },
  }));
}

/** Back to the example. */
export const resetDraft = (callId: string): void => changeDraft(callId, UNTOUCHED);

/** Whether it is worth asking for whom a call is made. Reading is reading, whoever does it. */
export const asksForWhom = ({ speaksFor, access }: ApiCall): boolean => speaksFor && access === "write";

/** Who a call is made for, when the key itself does not belong to anybody. */
export function personFor(call: ApiCall, { personId }: Draft): string | null {
  const access = useServerLink.getState().status?.access;
  if (!asksForWhom(call) || !access || access.person) return null;
  if (personId !== null) return personId || null;
  // Only a manager can answer, so the call would be pointless without one.
  return call.id === "answerPrice" ? (access.people.find(({ role }) => role === "manager")?.id ?? null) : null;
}

/** The call as it would go out now, and what is wrong with it if anything is. */
export function prepared(call: ApiCall, draft = draftFor(getState().drafts, call.id)) {
  return prepare(call, draft, getState().known, {
    personId: personFor(call, draft),
    repeatKey: newRepeatKey(),
  });
}

/** A sandbox hands out keys to anyone, so there is no reason to answer with a lecture about them. */
function lacksKey({ access }: ApiCall): boolean {
  const { key, status, problem } = useServerLink.getState();
  const wanted = access === "read" || access === "write" || access === "admin";
  return wanted && status?.mode === "sandbox" && (!key || problem?.status === 401);
}

let stopper: AbortController | null = null;

export const stop = (): void => stopper?.abort();

async function ask({ method, path, headers, text, file }: Outgoing): Promise<Answer> {
  const { key } = useServerLink.getState();
  const form = new FormData();
  if (file) form.append("file", file);
  const started = performance.now();
  const response = await fetch(path, {
    method,
    headers: { ...headers, ...(key ? { Authorization: `Bearer ${key}` } : {}) },
    body: file ? form : text,
    signal: stopper!.signal,
    cache: "no-store",
  });
  return readAnswer(response, () => performance.now() - started);
}

function whyNothing(error: unknown): string {
  if (stopper?.signal.aborted) return "You stopped it. The server may have finished the work all the same.";
  if (error instanceof ApiError) return error.message;
  return "The server did not answer. Check that it is running, then send the call again.";
}

/** Sends one call. True when it went well. */
export async function send(call: ApiCall, draft?: Draft): Promise<boolean> {
  const { id } = call;
  const { outgoing, flaws } = prepared(call, draft);
  setState((now) => ({ flaws: { ...now.flaws, [id]: flaws ?? NO_FLAWS } }));
  if (flaws) return false;

  stopper = new AbortController();
  setState({ running: id });
  let outcome: Outcome;
  try {
    // Pressed before the page heard from the server, or while the server was away.
    if (!useServerLink.getState().status) await checkServer();
    if (lacksKey(call)) await openSandbox();
    const answer = await ask(outgoing);
    outcome = { kind: "answer", answer, words: inWords(id, answer) };
  } catch (error) {
    outcome = { kind: "nothing", why: whyNothing(error) };
  }

  const status = outcome.kind === "answer" ? outcome.answer.status : null;
  const well = status !== null && status < 400;
  setState(({ outcomes, known }) => ({
    running: null,
    outcomes: { ...outcomes, [id]: outcome },
    known: well && outcome.kind === "answer" ? { ...known, ...learnFrom(id, outcome.answer.json) } : known,
  }));
  if (status === 401) void checkServer();
  return well;
}

/** Runs the six calls in order and stops at the first that does not go well. */
export async function walk(calls: ApiCall[]): Promise<void> {
  setState({ walking: true, steady: true, outcomes: {} });
  for (const { id } of WALK) {
    setState({ callId: id });
    const call = calls.find((one) => one.id === id)!;
    // Ids typed for an earlier order would lead astray.
    if (!(await send(call, { ...draftFor(getState().drafts, id), params: {} }))) break;
  }
  setState({ walking: false });
}

/** How long all six took together, once every one of them has gone well. */
export function walkTime(outcomes: ConsoleState["outcomes"]): number | null {
  const times = WALK.map(({ id }) => {
    const outcome = outcomes[id];
    return outcome?.kind === "answer" && outcome.answer.status < 400 ? outcome.answer.ms : null;
  });
  return times.every((ms) => ms !== null) ? times.reduce((sum, ms) => sum + ms, 0) : null;
}
