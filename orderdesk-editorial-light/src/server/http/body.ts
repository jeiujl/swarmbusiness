import { z } from "zod";
import { sha256 } from "@/server/crypto";
import { ApiProblem, type FieldError } from "@/server/http/problem";

/** Reading request bodies: how much, of what kind, and what is wrong with them. */

export const KB = 1024;
export const MB = 1024 * KB;

export interface Parsed<T> {
  value: T;
  /** The same for two requests that ask for the same thing. */
  fingerprint: string;
}

export interface BodyReader<T> {
  maxBytes: number;
  /** What may come around that, such as the parts of a form. It is not counted against whoever sends it. */
  room?: number;
  /** An absent body is fine. */
  optional: boolean;
  /** By media type, for the OpenAPI document. */
  content: Record<string, { schema: z.ZodType; example?: unknown }>;
  parse(
    bytes: Uint8Array<ArrayBuffer>,
    mediaType: string,
    contentType: string,
    headers: Headers,
  ): Promise<Parsed<T>>;
}

export const sizeLabel = (bytes: number) => (bytes >= MB ? `${bytes / MB} MB` : `${Math.round(bytes / KB)} KB`);

/** Everything in the stream, or null as soon as it turns out to be longer than it may be. */
export async function collect(
  stream: ReadableStream<Uint8Array> | null,
  maxBytes: number,
): Promise<Uint8Array<ArrayBuffer> | null> {
  if (!stream) return new Uint8Array(0);
  const chunks: Uint8Array[] = [];
  let length = 0;
  const reader = stream.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > maxBytes) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length);
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, at);
    at += chunk.byteLength;
  }
  return bytes;
}

const tooLarge = (maxBytes: number) =>
  new ApiProblem("too-large", `This call accepts up to ${sizeLabel(maxBytes)}.`);

async function readBytes(
  request: Request,
  { maxBytes, room = 0 }: Pick<BodyReader<unknown>, "maxBytes" | "room">,
): Promise<Uint8Array<ArrayBuffer>> {
  const announced = Number(request.headers.get("content-length") ?? 0);
  const bytes = announced > maxBytes + room ? null : await collect(request.body, maxBytes + room);
  if (bytes) return bytes;
  throw tooLarge(maxBytes);
}

/** ["lines", 0, "qty"] as "lines[0].qty" */
const pathLabel = (path: PropertyKey[]): string =>
  path.reduce<string>(
    (label, part) =>
      typeof part === "number" ? `${label}[${part}]` : label ? `${label}.${String(part)}` : String(part),
    "",
  );

const KINDS: Record<string, string> = {
  string: "text",
  number: "a number",
  int: "a whole number",
  boolean: "true or false",
  array: "a list",
  object: "an object",
  record: "an object",
  file: "a file",
};

/** What is wrong with a value, in words. Used wherever the schema has nothing better to say. */
function plainMessage(issue: z.core.$ZodRawIssue): string | undefined {
  switch (issue.code) {
    case "invalid_type":
      return issue.input === undefined
        ? "Is missing"
        : `Has to be ${KINDS[issue.expected] ?? issue.expected}`;
    case "invalid_value":
      return issue.values.length === 1
        ? `Has to be ${String(issue.values[0])}`
        : `Has to be one of ${issue.values.join(", ")}`;
    case "too_small": {
      const least = String(issue.minimum);
      if (issue.origin === "string") return `Needs at least ${least} characters`;
      if (issue.origin === "array") return least === "1" ? "Cannot be empty" : `Needs at least ${least}`;
      return issue.inclusive ? `Cannot be less than ${least}` : `Has to be more than ${least}`;
    }
    case "too_big": {
      const most = Number(issue.maximum).toLocaleString("en-US");
      if (issue.origin === "string") return `Cannot be longer than ${most} characters`;
      if (issue.origin === "array") return `Cannot be more than ${most}`;
      return issue.inclusive ? `Cannot be more than ${most}` : `Has to be less than ${most}`;
    }
    case "invalid_format":
      if (issue.format === "datetime") return "Has to look like 2027-01-12T07:42:00-06:00";
      if (issue.format === "date") return "Has to look like 2027-01-12";
      return "Is not in the right form";
    default:
      return undefined;
  }
}

export function fieldErrors(error: z.ZodError): FieldError[] {
  return error.issues.slice(0, 50).flatMap((issue): FieldError[] => {
    if (issue.code === "unrecognized_keys") {
      return issue.keys.map((key) => ({
        path: pathLabel([...issue.path, key]),
        message: "There is no such field",
      }));
    }
    return [{ path: pathLabel(issue.path), message: issue.message }];
  });
}

/** Validates, and turns what is wrong into one problem document that lists all of it. */
export async function check<S extends z.ZodType>(
  schema: S,
  value: unknown,
  what: string,
): Promise<z.output<S>> {
  const read = await schema.safeParseAsync(value, { error: plainMessage });
  if (read.success) return read.data;
  throw invalid(what, fieldErrors(read.error), read.error.issues.length);
}

/** The problem document for a list of things that are wrong. The first one goes into the detail. */
export function invalid(what: string, errors: FieldError[], all = errors.length): ApiProblem {
  const [first] = errors;
  const where = first.path ? `${first.path}: ${first.message}` : first.message;
  const more = all > 1 ? ` There are ${all} problems in all.` : "";
  return new ApiProblem("validation-failed", `Check the ${what}. ${where}.${more}`, { errors });
}

/** The same for one value of many, for callers that decide themselves what to do about it. */
export function problemsWith(schema: z.ZodType, value: unknown): FieldError[] {
  const read = schema.safeParse(value, { error: plainMessage });
  return read.success ? [] : fieldErrors(read.error);
}

function decode(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new ApiProblem("malformed-request", "The body has to be UTF-8 text.");
  }
}

function parseJson(bytes: Uint8Array): unknown {
  const text = decode(bytes);
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiProblem("malformed-request", "The body is not valid JSON.");
  }
}

interface JsonOptions<S extends z.ZodType> {
  maxBytes?: number;
  optional?: boolean;
  /** Shown in the reference and filled in on the Connections page. */
  example?: z.input<S>;
}

/** A JSON body. */
export function json<S extends z.ZodType>(
  schema: S,
  { maxBytes = MB, optional = false, example }: JsonOptions<S> = {},
): BodyReader<z.output<S>> {
  return {
    maxBytes,
    optional,
    content: { "application/json": { schema, example } },
    async parse(bytes) {
      const value = bytes.length === 0 && optional ? {} : parseJson(bytes);
      return { value: await check(schema, value, "body"), fingerprint: sha256(bytes) };
    },
  };
}

/** A JSON body that proves where it comes from. It is not looked at until verify has passed it. */
export function signedJson<S extends z.ZodType>(
  schema: S,
  { maxBytes, verify }: { maxBytes: number; verify: (headers: Headers, body: string) => void },
): BodyReader<z.output<S>> {
  return {
    maxBytes,
    optional: false,
    content: { "application/json": { schema } },
    async parse(bytes, _mediaType, _contentType, headers) {
      verify(headers, decode(bytes));
      return { value: await check(schema, parseJson(bytes), "body"), fingerprint: sha256(bytes) };
    },
  };
}

export interface Upload<F> {
  file: File;
  fields: F;
}

/** For the boundaries of a form, the name of the file and the fields beside it. */
const FORM_ROOM = 64 * KB;

/** One file, sent the way a web form sends it, with some text fields beside it. */
export function upload<S extends z.ZodObject>(
  fields: S,
  { maxBytes }: { maxBytes: number },
): BodyReader<Upload<z.output<S>>> {
  const file = z.file().meta({ description: "The file itself" });
  return {
    maxBytes,
    room: FORM_ROOM,
    optional: false,
    content: { "multipart/form-data": { schema: z.strictObject({ file, ...fields.shape }) } },
    async parse(bytes, _mediaType, contentType) {
      let form: FormData;
      try {
        form = await new Response(bytes, { headers: { "Content-Type": contentType } }).formData();
      } catch {
        throw new ApiProblem("malformed-request", "The form could not be read.");
      }
      const file = form.get("file");
      if (!(file instanceof File) || file.size === 0) {
        throw new ApiProblem("validation-failed", "Put a file in the form field named file.", {
          errors: [{ path: "file", message: "A file that is not empty is needed" }],
        });
      }
      if (file.size > maxBytes) throw tooLarge(maxBytes);
      const rest = [...form.entries()].filter(([name]) => name !== "file");
      // The boundary between parts differs every time a form is sent, so the
      // parts are compared, not the bytes around them.
      const contents = sha256(new Uint8Array(await file.arrayBuffer()));
      const fingerprint = sha256(JSON.stringify([file.name, file.type, contents, rest]));
      return {
        value: { file, fields: await check(fields, Object.fromEntries(rest), "form") },
        fingerprint,
      };
    },
  };
}

/** Plain text of one kind, such as a CSV file. */
export function plainText(
  mediaType: string,
  { maxBytes, example }: { maxBytes: number; example?: string },
): BodyReader<string> {
  return {
    maxBytes,
    optional: false,
    content: { [mediaType]: { schema: z.string(), example } },
    async parse(bytes) {
      return { value: decode(bytes), fingerprint: sha256(bytes) };
    },
  };
}

type Kinds = Record<string, BodyReader<unknown>>;
type OneOf<K extends Kinds> = {
  [N in keyof K]: { kind: N; value: K[N] extends BodyReader<infer T> ? T : never };
}[keyof K];

/** Any of several kinds of body, told apart by the Content-Type header. */
export function oneOf<K extends Kinds>(kinds: K): BodyReader<OneOf<K>> {
  const readers = Object.entries(kinds);
  return {
    maxBytes: Math.max(...readers.map(([, reader]) => reader.maxBytes)),
    room: Math.max(...readers.map(([, { room = 0 }]) => room)),
    optional: false,
    content: Object.assign({}, ...readers.map(([, reader]) => reader.content)),
    async parse(bytes, mediaType, contentType, headers) {
      const [kind, reader] = readers.find(([, r]) => mediaType in r.content)!;
      const { value, fingerprint } = await reader.parse(bytes, mediaType, contentType, headers);
      return { value: { kind, value } as OneOf<K>, fingerprint };
    },
  };
}

/** Reads and validates a body with the reader that goes with the call. */
export async function readBody<T>(request: Request, reader: BodyReader<T>): Promise<Parsed<T>> {
  const contentType = request.headers.get("content-type") ?? "";
  const mediaType = contentType.split(";")[0].trim().toLowerCase();
  const accepted = Object.keys(reader.content);
  const bytes = await readBytes(request, reader);
  if (bytes.length === 0 && !reader.optional) {
    throw new ApiProblem("malformed-request", `This call needs a body: ${accepted.join(" or ")}.`);
  }
  if (bytes.length > 0 && !accepted.includes(mediaType)) {
    throw new ApiProblem(
      "unsupported-type",
      `Send ${accepted.join(" or ")}${mediaType ? `, not ${mediaType}` : " and say so in Content-Type"}.`,
      { headers: { Accept: accepted.join(", ") } },
    );
  }
  return reader.parse(bytes, mediaType, contentType, request.headers);
}
