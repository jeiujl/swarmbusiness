import type { Verdict } from "@/lib/engine/compare";
import type { Found } from "@/lib/engine/match";
import type { Piece } from "@/lib/engine/pieces";
import { bare } from "@/lib/engine/text";
import { holds, volumeWords } from "@/lib/engine/volumes";
import type { Meaning } from "@/lib/engine/words";
import type { Candidate, CrossReference, Sku } from "@/lib/types";

/** Puts what the matcher found into words a person can check against the document. */

const NAMES: Record<string, (value: string) => string> = {
  amps: (v) => `${v} A`,
  poles: (v) => `${v} pole`,
  volts: (v) => `${v} V`,
  coil: (v) => `${v} V coil`,
  mfd: (v) => `${v} MFD`,
  hp: (v) => `${v} HP`,
  rpm: (v) => `${v} RPM`,
  phase: (v) => (v === "1" ? "single phase" : `${v} phase`),
  awg: (v) => `${v} gauge`,
  size: (v) => `${v} inch`,
  lengthFt: (v) => `${v} ft`,
  weightLb: (v) => `${v} lb`,
  merv: (v) => `MERV ${v}`,
  gang: (v) => `${v} gang`,
  family: (v) => v,
  watts: (v) => `${v} W`,
  kelvin: (v) => `${v} K`,
  ways: (v) => `${v} way`,
  tons: (v) => `${v} ton`,
  va: (v) => `${v} VA`,
  psi: (v) => `${v} PSI`,
  teeth: (v) => `${v} teeth per inch`,
  degrees: (v) => `${v} degrees`,
  deep: (v) => `${v} inch deep`,
  holds: (v) => volumeWords(Number(v)),
  schedule: (v) => `schedule ${v}`,
  stages: (v) => v,
  circuits: (v) => `${v} circuit`,
  spaces: (v) => `${v} space`,
  conductors: (v) => `${v} conductor`,
  percent: (v) => `${v}%`,
  blades: (v) => `${v} blade`,
};

/** "@amps=20" as "20 A". Null for what is no attribute. */
function said(meaning: Meaning): { name: string; words: string } | null {
  if (!meaning.startsWith("@")) return null;
  const eq = meaning.indexOf("=");
  const name = meaning.slice(1, eq);
  const value = meaning.slice(eq + 1);
  return { name, words: NAMES[name]?.(value) ?? value };
}

const isStated = (sku: Sku, name: string): name is keyof Sku["attrs"] => name in sku.attrs;
const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** What the number they wrote says about the item. */
function numberEvidence({ item, comparison }: Found, piece: Piece): string | null {
  const { hit, versionOf } = comparison;
  if (versionOf) return `The version of ${versionOf.sku.mpn} that they describe`;
  if (!hit) return null;
  const { sku } = item;
  const token = piece.ask.parts.find((part) => part.token.hits.some((h) => h.item === hit.item))?.token;
  const written = token?.value ?? hit.printed;
  if (hit.kind === "cross") {
    const read = hit.how === "exact" ? hit.printed : `${written}, read as ${hit.printed},`;
    return `${hit.brand} ${read} crosses to ${sku.mpn}`;
  }
  switch (hit.how) {
    case "repaired":
    case "changed":
      return `Read ${written} as ${hit.printed}`;
    case "longer":
      return `${written} starts with ${hit.printed}`;
    case "piece": {
      const isOnlyOne = token?.hits.every((h) => h.item === hit.item);
      return isOnlyOne ? `${hit.printed} is the only ${written.toUpperCase()} we carry` : `${written} is part of ${hit.printed}`;
    }
    default:
      if (hit.kind === "words") return "Our own description, word for word";
      if (hit.kind === "house") return `Our item number ${sku.id}`;
      return hit.kind === "alias" ? `“${written}” is ${sku.mpn}` : `Part number ${sku.mpn} matches exactly`;
  }
}

/** One fact from the request held against the item, "20 A matches". */
function factEvidence(sku: Sku, means: Meaning[], verdict: Verdict, lentFrom: string | null): string | null {
  const facts = means.map(said).filter((fact) => fact !== null);
  if (facts.length === 0) return null;
  const right = facts.find((fact) => isStated(sku, fact.name) && String(sku.attrs[fact.name]) !== "") ?? facts[0];
  if (verdict === "matches") return lentFrom ? `${sentence(right.words)} taken from ${lentFrom}` : `${sentence(right.words)} matches`;
  const own = right.name === "holds" ? holds(sku) : null;
  const has = own !== null ? volumeWords(own) : isStated(sku, right.name) ? (NAMES[right.name]?.(String(sku.attrs[right.name])) ?? String(sku.attrs[right.name])) : null;
  if (verdict === "covers" && has) return `They wrote ${right.words}, and this is good for ${has}`;
  if (verdict === "contradicts" && has && !lentFrom) return `They wrote ${right.words}, this is ${has}`;
  return null;
}

/** At most this many reasons. More is a wall of text. */
const REASONS = 5;

/** Short reasons for one candidate, the strongest first. */
export function evidenceOf(found: Found, piece: Piece): string[] {
  const { comparison, item } = found;
  const { sku } = item;
  const reasons: string[] = [];
  const number = numberEvidence(found, piece);
  if (number) reasons.push(number);
  if (comparison.alias) reasons.push(`“${comparison.alias}” is what people call it`);

  const facts: string[] = [];
  const against: string[] = [];
  piece.ask.words.forEach(({ token, role, head, lent }, i) => {
    const verdict = comparison.verdicts[i];
    const from = lent ? (piece.loan?.from ?? null) : null;
    const { read, wrote } = token;
    if (read && wrote && verdict === "matches" && role !== "part" && bare(read) !== bare(wrote)) facts.unshift(`Read “${wrote}” as ${read}`);
    if (role === "fact" || (role === "number" && token.means.some((m) => m.startsWith("@")))) {
      const words = factEvidence(sku, token.means, verdict, from);
      if (words) (verdict === "matches" ? facts : against).push(words);
    } else if (role === "number" && verdict === "matches") facts.push(`${token.value} is in the description`);
    else if (role === "brand" && verdict === "matches") facts.push(`${sku.brand} matches`);
    else if (head && verdict === "matches" && !comparison.alias && !number) {
      facts.push(lent ? `Taken to be ${sku.kind}, from ${from}` : `${sentence(sku.kind)} is what they ask for`);
    }
  });
  return [...new Set([...reasons, ...against, ...facts])].slice(0, REASONS);
}

export const candidateOf = (found: Found, piece: Piece, confidence = found.confidence): Candidate => ({
  skuId: found.item.sku.id,
  confidence: Math.min(99, Math.max(1, confidence)),
  method: found.method,
  evidence: evidenceOf(found, piece),
});

/** The other maker's number, when that is how the item was found. */
export function crossedFrom(found: Found | null): CrossReference | null {
  const hit = found?.comparison.hit;
  return hit?.kind === "cross" ? { brand: hit.brand, mpn: hit.printed } : null;
}

const CHOICES: { name: keyof Sku["attrs"]; words: string }[] = [
  { name: "family", words: "family" }, { name: "amps", words: "amps" }, { name: "poles", words: "poles" },
  { name: "volts", words: "volts" }, { name: "coil", words: "coil voltage" }, { name: "size", words: "size" },
  { name: "dims", words: "size" }, { name: "awg", words: "gauge" }, { name: "cable", words: "gauge and conductors" },
  { name: "color", words: "color" }, { name: "stranding", words: "solid or stranded" }, { name: "material", words: "material" },
  { name: "mfd", words: "MFD" }, { name: "hp", words: "horsepower" }, { name: "rpm", words: "speed" }, { name: "phase", words: "phase" },
  { name: "merv", words: "MERV rating" }, { name: "lengthFt", words: "length" }, { name: "weightLb", words: "weight" },
  { name: "refrigerant", words: "refrigerant" }, { name: "shape", words: "shape" }, { name: "gang", words: "gangs" }, { name: "code", words: "type" },
];

/** What people call a value that our catalog has short. */
const SPOKEN: Record<string, string> = { RMC: "rigid", IMC: "IMC" };

/** "Size: 8 CU IN or 16 CU IN": the one place where two descriptions part. */
function partIn(one: Sku, other: Sku): string | null {
  const rows = [one, other].map(({ description }) => description.split(" "));
  if (rows[0].length !== rows[1].length) return null;
  const parted = rows[0].flatMap((word, i) => (word === rows[1][i] ? [] : [i]));
  if (parted.length !== 1) return null;
  const isSize = rows.every((row) => /^\d/.test(row[parted[0]]));
  return `${isSize ? "size" : "kind"}: ${rows.map((row) => row.slice(parted[0], parted[0] + (isSize ? 3 : 1)).join(" ")).join(" or ")}`;
}

/** What sets the items apart that fit equally well: "color: black, white or green". */
export function differenceBetween(skus: Sku[]): string | null {
  for (const { name, words } of CHOICES) {
    const values = [...new Set(skus.map((sku) => sku.attrs[name]).map((v) => (v == null ? "" : (SPOKEN[String(v)] ?? String(v)))))];
    if (values.length < 2 || values.includes("")) continue;
    const shown = values.slice(0, 4);
    const list = shown.length > 1 ? `${shown.slice(0, -1).join(", ")} or ${shown[shown.length - 1]}` : shown[0];
    return `${words}: ${list}`;
  }
  for (const other of skus.slice(1)) {
    const part = partIn(skus[0], other);
    if (part) return part;
  }
  const brands = [...new Set(skus.map((sku) => sku.brand))];
  return brands.length > 1 ? `brand: ${brands.slice(0, 3).join(" or ")}` : null;
}
