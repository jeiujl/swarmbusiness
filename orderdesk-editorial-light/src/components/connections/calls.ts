/**
 * The calls of the API as the Connections page shows them, read from the OpenAPI
 * document. This runs on the server, once, so the browser gets a short list and
 * not the whole document.
 */

export type CallAccess = "open" | "optional" | "read" | "write" | "admin" | "signed" | "scheduler";

export interface Field {
  /** "from.email", "items[].cost" */
  name: string;
  type: string;
  required: boolean;
  about: string;
}

export interface Param extends Field {
  in: "path" | "query";
  /** The values it can have, when they are a short list. */
  options: string[];
  /** What it is when it is left out. */
  fallback: string;
  example: string;
}

export interface Body {
  /** "application/json" */
  type: string;
  /** Ready to edit: JSON over several lines, or the text of a file. */
  example: string;
  fields: Field[];
}

export interface ApiCall {
  /** The operationId: "approveOrder" */
  id: string;
  method: string;
  /** Under /api/v1: "/orders/{orderId}/approve" */
  path: string;
  group: string;
  summary: string;
  about: string;
  access: CallAccess;
  /** Can name the person it is made for. */
  speaksFor: boolean;
  /** Takes an Idempotency-Key. */
  repeatable: boolean;
  /** Answers with a file and not with JSON. */
  file: boolean;
  params: Param[];
  bodies: Body[];
  answers: { status: number; about: string }[];
  /** Codes from the error table. */
  problems: string[];
}

export interface Reference {
  groups: { name: string; about: string }[];
  calls: ApiCall[];
}

/* ------------------------------------------------------------------ */
/* The document, as far as it is read here                             */
/* ------------------------------------------------------------------ */

interface Schema {
  $ref?: string;
  type?: string | string[];
  format?: string;
  enum?: unknown[];
  const?: unknown;
  anyOf?: Schema[];
  oneOf?: Schema[];
  items?: Schema;
  properties?: Record<string, Schema>;
  required?: string[];
  description?: string;
  default?: unknown;
  examples?: unknown[];
}

interface Described {
  operationId: string;
  tags: string[];
  summary: string;
  description?: string;
  security: Record<string, string[]>[];
  parameters: { $ref?: string; name: string; in: "path" | "query"; required: boolean; description?: string; schema: Schema }[];
  requestBody?: { content: Record<string, { schema: Schema; example?: unknown }> };
  responses: Record<string, { description: string; content?: Record<string, unknown> }>;
}

interface OpenApi {
  tags: { name: string; description: string }[];
  paths: Record<string, Record<string, Described>>;
  components: { schemas: Record<string, Schema> };
}

/* ------------------------------------------------------------------ */
/* Fields                                                              */
/* ------------------------------------------------------------------ */

type Named = OpenApi["components"]["schemas"];

function resolve(schema: Schema, named: Named): Schema {
  if (!schema.$ref) return schema;
  const { description } = schema;
  const found = resolve(named[schema.$ref.split("/").at(-1)!], named);
  return description ? { ...found, description } : found;
}

const FORMAT: Record<string, string> = {
  "date-time": "time",
  date: "date",
  email: "email address",
  binary: "file",
};
const PLAIN: Record<string, string> = {
  string: "text",
  integer: "whole number",
  boolean: "true or false",
};

/** A short list of values is worth spelling out. A long one is in the OpenAPI document. */
const FEW = 6;

function typeOf(schema: Schema, named: Named): string {
  const { const: only, enum: values, anyOf, oneOf, type, format, items } = resolve(schema, named);
  if (only !== undefined) return JSON.stringify(only);
  if (values) return values.length <= FEW ? values.map(String).join(", ") : `one of ${values.length} values`;
  const choices = anyOf ?? oneOf;
  if (choices) return [...new Set(choices.map((choice) => typeOf(choice, named)))].join(" or ");
  if (Array.isArray(type)) return type.map((one) => PLAIN[one] ?? one).join(" or ");
  if (type === "array") return `list of ${items ? typeOf(items, named) : "anything"}`;
  return FORMAT[format ?? ""] ?? PLAIN[type ?? ""] ?? type ?? "anything";
}

/** The object behind a field: itself, what it lists, or the one of its choices that is not null. */
function insideOf(schema: Schema, named: Named): { schema: Schema; list: boolean } | null {
  const found = resolve(schema, named);
  if (found.properties) return { schema: found, list: false };
  if (found.items) {
    const each = insideOf(found.items, named);
    return each && { ...each, list: true };
  }
  const objects = (found.anyOf ?? found.oneOf ?? []).map((choice) => insideOf(choice, named)).filter((one) => one !== null);
  return objects.length === 1 ? objects[0] : null;
}

/** More rows than this and nobody reads them. */
const MOST_FIELDS = 26;

/** What can be sent, one level deeper as long as the list stays short enough to read. */
function fieldsOf(schema: Schema, named: Named): Field[] {
  const level = (parent: Schema, prefix: string) =>
    Object.entries(parent.properties ?? {}).map(([name, child]) => ({
      field: {
        name: `${prefix}${name}`,
        type: typeOf(child, named),
        required: parent.required?.includes(name) ?? false,
        about: resolve(child, named).description ?? "",
      },
      child,
    }));

  const top = level(resolve(schema, named), "");
  let left = MOST_FIELDS - top.length;
  return top.flatMap(({ field, child }) => {
    const inside = insideOf(child, named);
    if (!inside) return [field];
    const below = level(inside.schema, `${field.name}${inside.list ? "[]" : ""}.`).map((one) => one.field);
    left -= below.length;
    return left >= 0 ? [field, ...below] : [field];
  });
}

/* ------------------------------------------------------------------ */
/* Calls                                                               */
/* ------------------------------------------------------------------ */

const KNOWN_SCOPES = ["read", "write", "admin"] as const;

function accessOf(security: Described["security"]): CallAccess {
  if (security.length === 0) return "open";
  if (security.length > 1) return "optional";
  const [one] = security;
  if (one.webhookSignature) return "signed";
  if (one.schedulerSecret) return "scheduler";
  return KNOWN_SCOPES.find((scope) => one.apiKey.includes(scope))!;
}

const plain = (value: unknown): string => (value === undefined ? "" : String(value));

function paramOf({ name, in: place, required, description, schema }: Described["parameters"][number], named: Named): Param {
  const { enum: values, default: fallback, examples } = resolve(schema, named);
  return {
    name,
    in: place,
    type: typeOf(schema, named),
    required,
    about: description ?? "",
    options: values?.map(String) ?? [],
    fallback: plain(fallback),
    example: plain(examples?.[0]),
  };
}

const written = (example: unknown): string =>
  typeof example === "string" ? example : example === undefined ? "" : JSON.stringify(example, null, 2);

function callOf(method: string, path: string, described: Described, named: Named): ApiCall {
  const { operationId, tags, summary, description, security, parameters, requestBody, responses } = described;
  const refs = parameters.flatMap(({ $ref }) => ($ref ? [$ref.split("/").at(-1)] : []));
  const answers = Object.entries(responses).map(([status, answer]) => ({ ...answer, status: Number(status) }));
  const good = answers.filter(({ status }) => status < 300);
  return {
    id: operationId,
    method: method.toUpperCase(),
    path,
    group: tags[0],
    summary,
    about: description ?? "",
    access: accessOf(security),
    speaksFor: refs.includes("Person"),
    repeatable: refs.includes("IdempotencyKey"),
    file: good.some(({ content }) => content !== undefined && !("application/json" in content)),
    params: parameters.filter(({ $ref }) => !$ref).map((param) => paramOf(param, named)),
    bodies: Object.entries(requestBody?.content ?? {}).map(([type, { schema, example }]) => ({
      type,
      example: written(example),
      fields: fieldsOf(schema, named),
    })),
    answers: good.map(({ status, description: about }) => ({ status, about })),
    problems: answers
      .filter(({ status }) => status >= 400)
      .flatMap(({ description: codes }) => [...codes.matchAll(/`([a-z-]+)`/g)].map(([, code]) => code)),
  };
}

/** For one address: reading it, and then what changes it. */
const ORDER = ["GET", "POST", "PATCH", "PUT", "DELETE"];

export function referenceFrom(document: unknown): Reference {
  const { tags, paths, components } = document as OpenApi;
  const calls = Object.entries(paths).flatMap(([path, methods]) =>
    Object.entries(methods).map(([method, described]) => callOf(method, path, described, components.schemas)),
  );
  const names = tags.map(({ name }) => name);
  return {
    groups: tags.map(({ name, description }) => ({ name, about: description })),
    calls: calls.sort(
      (a, b) =>
        names.indexOf(a.group) - names.indexOf(b.group) ||
        a.path.localeCompare(b.path, "en") ||
        ORDER.indexOf(a.method) - ORDER.indexOf(b.method),
    ),
  };
}
