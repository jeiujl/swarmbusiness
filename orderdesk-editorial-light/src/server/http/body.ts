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
  /** An absent body is fine. */
  optional: boolean;
  /** By media type, for the OpenAPI document. */
  content: Record<string, { schema: z.ZodType }>;
  parse(bytes: Uint8Array<ArrayBuffer>, mediaType: string, header: string): Promise<Parsed<T>>;
}

const sizeLabel = (bytes: number) => (bytes >= MB ? `${bytes / MB} MB` : `${Math.round(bytes / KB)} KB`);

/** Reads the body, and stops as soon as it is longer than it may be. */
export async function readBytes(
  request: Request,
  maxBytes: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const tooLarge = () =>
    new ApiProblem("too-large", `This call accepts up to ${sizeLabel(maxBytes)}.`);
  if (Number(request.headers.get("content-length") ?? 0) > maxBytes) throw tooLarge();
  if (!request.body) return new Uint8Array(0);

  const chunks: Uint8Array[] = [];
  let length = 0;
  const reader = request.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > maxBytes) {
      await reader.cancel().catch(() => {});
      throw tooLarge();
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

/** ["lines", 0, "qty"] as "lines[0].qty" */
const pathLabel = (path: PropertyKey[]): string =>
  path.reduce<string>(
    (label, part) =>
      typeof part === "number" ? `${label}[${part}]` : label ? `${label}.${String(part)}` : String(part),
    "",
  );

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
  const read = await schema.safeParseAsync(value);
  if (read.success) return read.data;
  const errors = fieldErrors(read.error);
  const [first] = errors;
  const where = first.path ? `${first.path}: ${first.message}` : first.message;
  const more = errors.length > 1 ? ` There are ${errors.length} problems in all.` : "";
  throw new ApiProblem("validation-failed", `Check the ${what}. ${where}.${more}`, { errors });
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

interface Limits {
  maxBytes?: number;
  optional?: boolean;
}

/** A JSON body. */
export function json<S extends z.ZodType>(
  schema: S,
  { maxBytes = MB, optional = false }: Limits = {},
): BodyReader<z.output<S>> {
  return {
    maxBytes,
    optional,
    content: { "application/json": { schema } },
    async parse(bytes) {
      const value = bytes.length === 0 && optional ? {} : parseJson(bytes);
      return { value: await check(schema, value, "body"), fingerprint: sha256(bytes) };
    },
  };
}

export interface Upload<F> {
  file: File;
  fields: F;
}

/** One file, sent the way a web form sends it, with some text fields beside it. */
export function upload<S extends z.ZodObject>(
  fields: S,
  { maxBytes }: { maxBytes: number },
): BodyReader<Upload<z.output<S>>> {
  const file = z.file().meta({ description: "The file itself" });
  return {
    maxBytes,
    optional: false,
    content: { "multipart/form-data": { schema: z.strictObject({ file, ...fields.shape }) } },
    async parse(bytes, _mediaType, header) {
      let form: FormData;
      try {
        form = await new Response(bytes, { headers: { "Content-Type": header } }).formData();
      } catch {
        throw new ApiProblem("malformed-request", "The form could not be read.");
      }
      const file = form.get("file");
      if (!(file instanceof File) || file.size === 0) {
        throw new ApiProblem("validation-failed", "Put a file in the form field named file.", {
          errors: [{ path: "file", message: "A file that is not empty is needed" }],
        });
      }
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
export function plainText(mediaType: string, { maxBytes }: { maxBytes: number }): BodyReader<string> {
  return {
    maxBytes,
    optional: false,
    content: { [mediaType]: { schema: z.string() } },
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
    optional: false,
    content: Object.assign({}, ...readers.map(([, reader]) => reader.content)),
    async parse(bytes, mediaType, header) {
      const [kind, reader] = readers.find(([, r]) => mediaType in r.content)!;
      const { value, fingerprint } = await reader.parse(bytes, mediaType, header);
      return { value: { kind, value } as OneOf<K>, fingerprint };
    },
  };
}

/** Reads and validates a body with the reader that goes with the call. */
export async function readBody<T>(request: Request, reader: BodyReader<T>): Promise<Parsed<T>> {
  const header = request.headers.get("content-type") ?? "";
  const mediaType = header.split(";")[0].trim().toLowerCase();
  const accepted = Object.keys(reader.content);
  const bytes = await readBytes(request, reader.maxBytes);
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
  return reader.parse(bytes, mediaType, header);
}
