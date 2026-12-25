import type { ApiCall, Body, Param } from "@/components/connections/calls";

/**
 * From what somebody filled in on the console to the call that goes out, and to
 * the same call as a cURL command. Pure, so both can be held against the API.
 */

export const API = "/api/v1";

/** What someone changed about a call. Whatever is absent stands as it was suggested. */
export interface Draft {
  params: Record<string, string>;
  /** Which of its bodies, by content type. */
  bodyType: string | null;
  /** JSON or the text of a file, by content type. */
  texts: Record<string, string>;
  file: File | null;
  /** Who the call is made for. "" is nobody. */
  personId: string | null;
}

export const UNTOUCHED: Draft = { params: {}, bodyType: null, texts: {}, file: null, personId: null };

/** Ids from earlier answers, by the name of the parameter they fit. */
export type Known = Record<string, string>;

/** Better starting points than the reference has, for trying things in this order. */
const SUGGESTED: Record<string, Record<string, string>> = {
  getErpFile: { layout: "prophet-21" },
  // Not the item that the sample request asks for, or that would stop working.
  removeItem: { itemId: "GAT-A35" },
};

/** Ids that no fresh sandbox has yet, and the call that makes the first one. */
const COMES_FROM: Record<string, string> = {
  orderId: "Filing a request fills this in.",
  documentId: "Filing a request fills this in.",
  quoteId: "Approving an order fills this in.",
  ids: "Approving an order fills this in.",
  exceptionId: "Asking for a lower price fills this in.",
  keyId: "Making a key fills this in.",
};

export const comesFrom = (name: string): string | undefined => COMES_FROM[name];

/** An example of such an id would only lead to an error, so the field stays empty instead. */
export const valueOf = (call: ApiCall, { name, example }: Param, draft: Draft, known: Known): string =>
  draft.params[name] ?? SUGGESTED[call.id]?.[name] ?? known[name] ?? (comesFrom(name) ? "" : example);

export const bodyOf = (call: ApiCall, { bodyType }: Draft): Body | null =>
  call.bodies.find(({ type }) => type === bodyType) ?? call.bodies[0] ?? null;

export const textOf = (body: Body, { texts }: Draft): string => texts[body.type] ?? body.example;

export const takesFile = ({ type }: Body): boolean => type === "multipart/form-data";

export interface Outgoing {
  method: string;
  /** With the version and the query: "/api/v1/quotes/erp?ids=Q-20001" */
  path: string;
  /** Without the key. */
  headers: Record<string, string>;
  text: string | null;
  file: File | null;
}

/** What has to be put right before it can go out. */
export interface Flaws {
  params: Record<string, string>;
  body: string | null;
}

export function addressOf(call: ApiCall, draft: Draft, known: Known): string {
  const query = new URLSearchParams();
  let path = call.path;
  for (const param of call.params) {
    const value = valueOf(call, param, draft, known).trim();
    if (param.in === "path") path = path.replace(`{${param.name}}`, value ? encodeURIComponent(value) : `{${param.name}}`);
    else if (value) query.set(param.name, value);
  }
  const search = query.toString();
  return `${API}${path}${search && `?${search}`}`;
}

export const NO_FLAWS: Flaws = { params: {}, body: null };

export function prepare(
  call: ApiCall,
  draft: Draft,
  known: Known,
  { personId, repeatKey }: { personId: string | null; repeatKey: string },
): { outgoing: Outgoing; flaws: Flaws | null } {
  const flaws: Flaws = { params: {}, body: null };
  for (const param of call.params) {
    if (!param.required || valueOf(call, param, draft, known).trim()) continue;
    flaws.params[param.name] = `This is needed. ${comesFrom(param.name) ?? "Fill it in."}`;
  }

  const body = bodyOf(call, draft);
  let text: string | null = null;
  if (body && takesFile(body)) {
    if (!draft.file) flaws.body = "Choose a file first.";
  } else if (body) {
    text = textOf(body, draft);
    if (body.type === "application/json") flaws.body = notJson(text);
    else if (!text.trim()) flaws.body = "There is nothing in it yet.";
  }

  return {
    flaws: flaws.body || Object.keys(flaws.params).length > 0 ? flaws : null,
    outgoing: {
      method: call.method,
      path: addressOf(call, draft, known),
      headers: {
        ...(body && !takesFile(body) ? { "Content-Type": body.type } : {}),
        ...(call.repeatable ? { "Idempotency-Key": repeatKey } : {}),
        ...(call.speaksFor && personId ? { "OrderDesk-Person": personId } : {}),
      },
      text,
      file: body && takesFile(body) ? draft.file : null,
    },
  };
}

function notJson(text: string): string | null {
  try {
    JSON.parse(text);
    return null;
  } catch (error) {
    return `This is not valid JSON. ${error instanceof Error ? error.message : ""}`.trim();
  }
}

/** Can stand in a command line as it is, whatever is in it. */
const quoted = (text: string) => `'${text.replaceAll("'", `'\\''`)}'`;

/** For bash and zsh. The key stays out of it: the command reads it from ORDERDESK_KEY. */
export function asCurl(
  { method, path, headers, text, file }: Outgoing,
  { origin, withKey, savesFile }: { origin: string; withKey: boolean; savesFile: boolean },
): string {
  const post = text !== null || file !== null;
  const parts = [
    // curl works out GET, and POST when there is something to send.
    `curl ${method === (post ? "POST" : "GET") ? "" : `-X ${method} `}${quoted(`${origin}${path}`)}`,
    ...(withKey ? [`-H "Authorization: Bearer $ORDERDESK_KEY"`] : []),
    ...Object.entries(headers).map(([name, value]) => `-H ${quoted(`${name}: ${value}`)}`),
    ...(text === null ? [] : [`--data-raw ${quoted(text)}`]),
    ...(file === null ? [] : [`--form ${quoted(`file=@"${file.name.replace(/["\\]/g, "\\$&")}"`)}`]),
    ...(savesFile ? ["--remote-name --remote-header-name"] : []),
  ];
  return parts.join(" \\\n  ");
}
