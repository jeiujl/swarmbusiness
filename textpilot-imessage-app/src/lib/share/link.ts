import { z } from "zod";
import { DAY, dayStart, MINUTE } from "@/lib/sim/clock";
import { SCENARIOS } from "@/lib/sim/data";
import type { Input, ScenarioId, SimTime, Tapback } from "@/lib/sim/types";
import { MAX_TEXT } from "@/lib/sim/world";
import { publicLog } from "./clean";
import { readCode } from "./code";
import type { PosterTheme } from "./palette";

/*
 * A shared conversation, small enough for a link: a version digit, then
 * base64url of deflated JSON. It holds what the visitor sent and the day they
 * sent it, never the replies. The page works those out again, so nobody can
 * put words in TextPilot's mouth by editing a link.
 */

export type Shared = {
  base: SimTime;
  theme: PosterTheme;
  /** The sharer's referral code. */
  code: string | null;
  inputs: Input[];
};

const VERSION = "1";

/** Longest link we hand out, and the longest we'll look at. Some apps cut links off not far above this. */
export const LONGEST_LINK = 1800;
const MOST_CHARACTERS = 2400;
/** Deflate can blow a short link up a thousandfold, so reading stops here. */
const MOST_BYTES = 16_384;
const MOST_INPUTS = 24;

/** Conversations start at 9:41, so the day is all that has to travel. */
const OPENING = 9 * 60 + 41;

/** Links store positions in these lists, so only ever add to the end. */
const PRESETS: readonly ScenarioId[] = ["dinner", "flight", "receipt", "briefing", "package", "call"];
const TAPBACKS = ["heart", "like", "dislike", "laugh", "emphasize", "question"] as const satisfies readonly Tapback[];
const TAPS = ["forget", "task", "nudge"] as const;

/* ------------------------------------------------------------------ shape */

const minutes = z.number().int().min(0).max(60 * 24 * 366);
const words = z.string().min(1).max(MAX_TEXT);
const preset = z.number().int().min(0).max(PRESETS.length - 1);
const key = z.string().min(1).max(80);

const packedInput = z.union([
  // A text, or one of the six suggestions by number.
  words,
  preset,
  // The same with the minute it was sent.
  z.tuple([words, minutes]),
  z.tuple([preset, minutes]),
  // Their own words for one of the six, which still get that one's reply.
  z.strictObject({ s: preset, t: words, m: minutes.optional() }),
  // A tap in the drawer, a reminder coming due, a tapback.
  z.strictObject({ k: z.enum(TAPS), v: key }),
  z.strictObject({ f: key, m: minutes }),
  z.strictObject({ r: z.number().int().min(1).max(9999), v: z.number().int().min(-1).max(TAPBACKS.length - 1) }),
]);

const packed = z.tuple([z.number().int().min(18_000).max(60_000), z.union([z.literal(0), z.literal(1)]), z.string().max(16), z.array(packedInput).min(1).max(MOST_INPUTS)]);

type Packed = z.infer<typeof packedInput>;

function pack(input: Input): Packed {
  switch (input.t) {
    case "text": {
      const { text, scenario, m } = input;
      if (!scenario) return m === undefined ? text : [text, m];
      const s = PRESETS.indexOf(scenario);
      if (text === SCENARIOS[scenario].text) return m === undefined ? s : [s, m];
      return { s, t: text, ...(m === undefined ? null : { m }) };
    }
    case "forget":
    case "task":
    case "nudge":
      return { k: input.t, v: input.key };
    case "fire":
      return { f: input.key, m: input.m };
    case "react":
      return { r: Number(input.messageId.slice(1)), v: input.tapback ? TAPBACKS.indexOf(input.tapback) : -1 };
  }
}

function unpack(p: Packed): Input {
  const text = (v: string | number, m?: number): Input => ({
    t: "text",
    ...(typeof v === "number" ? { text: SCENARIOS[PRESETS[v]].text, scenario: PRESETS[v] } : { text: v }),
    ...(m === undefined ? null : { m }),
  });
  if (typeof p === "string" || typeof p === "number") return text(p);
  if (Array.isArray(p)) return text(p[0], p[1]);
  if ("s" in p) return { t: "text", text: p.t, scenario: PRESETS[p.s], ...(p.m === undefined ? null : { m: p.m }) };
  if ("k" in p) return { t: p.k, key: p.v };
  if ("f" in p) return { t: "fire", key: p.f, m: p.m };
  return { t: "react", messageId: `m${p.r}`, tapback: TAPBACKS[p.v] ?? null };
}

/* ------------------------------------------------------------------ bytes */

const toBase64Url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

/** Runs bytes through a stream, giving up as soon as more than `most` come out. */
async function through(bytes: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream, most: number): Promise<Uint8Array> {
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > most) {
      await reader.cancel();
      throw new Error("Too big");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out;
}

/* ---------------------------------------------------------------- the two */

export type Encoded = { ok: true; data: string } | { ok: false; why: "long" | "model" | "browser" };

/** Packs a conversation for a link. The inputs should already have been through publicLog. */
export async function encodeShared({ base, theme, code, inputs }: Shared): Promise<Encoded> {
  // What a live model answered can't be worked out again, and must not be taken from a link.
  if (inputs.some((i) => i.t === "text" && i.answer)) return { ok: false, why: "model" };
  if (typeof CompressionStream === "undefined") return { ok: false, why: "browser" };
  const value = [Math.floor(base / DAY), theme === "dark" ? 1 : 0, code ?? "", inputs.map(pack)];
  // The same check a reader will make, so we never hand out a link that won't open.
  if (!packed.safeParse(value).success) return { ok: false, why: "long" };
  const bytes = await through(new TextEncoder().encode(JSON.stringify(value)), new CompressionStream("deflate-raw"), MOST_BYTES);
  const data = VERSION + toBase64Url(bytes);
  return data.length > LONGEST_LINK ? { ok: false, why: "long" } : { ok: true, data };
}

/** Reads a link. Anything that isn't exactly what we'd have written comes back as null. */
export async function decodeShared(data: string): Promise<Shared | null> {
  if (data.length > MOST_CHARACTERS || !/^1[\w-]+$/.test(data)) return null;
  try {
    const bytes = await through(fromBase64Url(data.slice(VERSION.length)), new DecompressionStream("deflate-raw"), MOST_BYTES);
    const read = packed.safeParse(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)));
    if (!read.success) return null;
    const [day, theme, code, list] = read.data;
    const base = dayStart(day * DAY) + OPENING * MINUTE;
    // Links can be made by hand, so what comes out is cleaned the same way as what goes in.
    const inputs = publicLog(base, list.map(unpack));
    if (!inputs.some((i) => i.t === "text")) return null;
    return { base, theme: theme ? "dark" : "light", code: readCode(code), inputs };
  } catch {
    return null;
  }
}
