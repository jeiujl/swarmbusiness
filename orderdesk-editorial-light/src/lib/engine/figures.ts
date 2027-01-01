import { asFraction, brokenDozen, isProperFraction, pairKind, readNumber, spelledOut, spokenSize, type NumberRead } from "@/lib/engine/numbers";
import { SPACED, TOUCHING, type Atom } from "@/lib/engine/text";
import { ouncesOf } from "@/lib/engine/volumes";
import { attribute, meaningsOf, numberKey, type Meaning } from "@/lib/engine/words";
import type { Attrs } from "@/lib/types";

/**
 * Numbers with what they measure: "20 amp", "3/4\"", "12-2", "20x25x1",
 * "1/4-20 x 1". The catalog's descriptions are read by the same rules.
 */

/** The attributes in the catalog, and a few more that descriptions mention. */
export type FactKey =
  | keyof Attrs
  | "watts" | "kelvin" | "lumens" | "ways" | "holds" | "tons" | "mm" | "degrees" | "btu" | "va"
  | "psi" | "teeth" | "kaic" | "conductors" | "spaces" | "circuits" | "deep" | "percent" | "schedule" | "cubic"
  | "frame" | "stages" | "bolts" | "blades";

export type Current = "AC" | "DC";

export interface Figure {
  next: number;
  /** A fact says what it measures. A bare number does not. */
  labelled: boolean;
  /** First the most likely meaning. */
  means: Meaning[];
  value: string;
  /** What it counts. NaN for pairs and dimensions, which are never a quantity. */
  n: number;
  spoken: boolean;
  /** Written "1 1/4", which could also be one of size 1/4. */
  loose: boolean;
  /** Which kind of volts, when it says: "24 VDC". */
  current?: Current;
}

/** Fluid ounces in what a volume may be written in. All of them say what something holds. */
const LIQUID = { gallons: 128, quarts: 32, pints: 16, ounces: 1, milliliters: 0.033814 } as const;
type Liquid = keyof typeof LIQUID;
type LabelKey = Exclude<FactKey, "holds"> | Liquid;
const isLiquid = (key: LabelKey): key is Liquid => key in LIQUID;

const LABELS: Partial<Record<LabelKey, string>> = {
  amps: "a amp amps ampere amperes amperios",
  volts: "v vac vdc volt volts voltios",
  poles: "p pole poles polo polos",
  phase: "ph phase phases fase fases",
  hp: "hp horse horses horsepower caballo caballos",
  mfd: "mfd mfds uf mf mic mics microfarad microfarads",
  rpm: "rpm rpms",
  awg: "awg ga gauge gage guage calibre",
  merv: "merv",
  watts: "w watt watts",
  kelvin: "k kelvin",
  lumens: "lm lumen lumens",
  ways: "way ways vias",
  gang: "g gang gangs dev",
  ounces: "oz ounce ounces onza onzas",
  milliliters: "ml milliliter milliliters",
  gallons: "gal gals gallon gallons galon galones",
  quarts: "qt qts quart quarts",
  pints: "pt pts pint pints",
  tons: "ton tons tonelada toneladas",
  mm: "mm",
  degrees: "deg degree degrees grados",
  btu: "btu btus btuh",
  va: "va",
  psi: "psi",
  teeth: "tpi tooth teeth",
  kaic: "kaic aic",
  conductors: "conductor conductors port ports",
  spaces: "space spaces",
  circuits: "circuit circuits ckt cir",
  frame: "fr frame",
  percent: "% percent pct",
  bolts: "bolt",
  blades: "blade blades aspas",
};

const LABEL_OF = new Map<string, LabelKey>(
  Object.entries(LABELS).flatMap(([key, words]) => words.split(" ").map((w) => [w, key as LabelKey] as const)),
);

/** Stated before the number: "merv 8", "sch 40", "size 1". */
const LABEL_BEFORE: Record<string, LabelKey> = {
  merv: "merv", sch: "schedule", sched: "schedule", schedule: "schedule", size: "size", awg: "awg", hp: "hp",
};
/** On a nameplate the label comes first, and nothing there is a count: "V 208-230  PH 1  HZ 60  RPM 1075". Null says nothing about an item of ours. */
const PLATE: Record<string, LabelKey | null> = {
  v: "volts", volts: "volts", ph: "phase", rpm: "rpm", fr: "frame", hz: null, sf: null, fla: null, rla: null, lra: null,
};
/** "coil 24", "bobina de 24". */
const COIL = /^(?:coil|bobina)$/;
/** "Fan coil 230v": a thing of its own, and not the coil in a contactor. */
const NAMES_COIL = /^(?:fan|blower|condenser|evap|evaporator)$/;
const COIL_VOLTS = /^(?:12|24|48|110|115|120|208|220|230|240|277|480)$/;

/** "5 5/8 dia" and "7/8 bore" are inches without saying so. */
const ACROSS_IT = /^(?:dia|diam|diameter|od|bore|shaft)$/;
/** What comes out of the wall or stands on a capacitor. At the end of the words such a figure is hardly a count. */
export const SUPPLIES = new Set([110, 115, 120, 208, 220, 230, 240, 277, 347, 370, 440, 460, 480, 575, 600]);
const INCHES = new Set(['"', "inch", "inches", "pulgada", "pulgadas", "pulg"]);
const ACROSS = new Set(["x", "by", "*"]);
const MACHINE_THREADS = new Set(["4/40", "6/32", "8/32", "10/24", "10/32", "12/24"]);

/** 110, 115, 120 and 125 are one outlet. 220, 230, 240 and 250 are one circuit. */
export function voltClass(volts: string): string {
  const v = Number(volts);
  if (v >= 110 && v <= 125) return "120";
  if (v >= 220 && v <= 250) return "240";
  if (v >= 440 && v <= 480) return "480";
  return v === 575 ? "600" : volts;
}

/** Every way a voltage can be stated on a nameplate, the exact one first. */
export const voltValues = (value: string): string[] => [
  ...new Set([value, ...value.split("/"), ...value.split("/").map(voltClass)]),
];

const REFRIGERANTS = new Set([
  "11", "12", "13", "22", "23", "32", "123", "124", "134", "290", "401", "402", "404", "407", "408", "409", "410", "414", "416",
  "417", "421", "422", "424", "427", "428", "434", "437", "438", "448", "449", "450", "452", "453", "454", "455", "458", "466",
  "470", "502", "507", "508", "513", "515", "600", "744", "1234",
]);

/** "R-407" fits both R-407A and R-407C, so an item answers to it with and without its letter. */
export const coolantValues = (name: string): string[] => [...new Set([name.toUpperCase(), name.replace(/\D+$/, "")])];

const coolant = (number: string, letter: string): Meaning => attribute("refrigerant", `R-${number}${letter.toUpperCase()}`);

const isUpper = (raw: string, atom: Atom) => {
  const ch = raw[atom.start];
  return ch >= "A" && ch <= "Z";
};

const near = (atom: Atom | undefined, gap: number = SPACED): atom is Atom => atom !== undefined && atom.gap <= gap;

/** The letter most people leave out. 407 has two in common use, so it stays open. */
const USUAL_LETTER: Record<string, string> = { "22": "", "32": "", "123": "", "134": "a", "404": "a", "410": "a", "448": "a", "449": "a", "454": "b", "507": "" };
export const gasOf = (number: string): Meaning | null => (number in USUAL_LETTER ? coolant(number, USUAL_LETTER[number]) : null);

interface Label {
  key: LabelKey;
  next: number;
  current?: Current;
}

/** "24vdc", "24 volts dc". Behind volts that stand alone, "ac" may as well start "AC disconnect". */
function voltsAt(atoms: Atom[], at: number): Label {
  const { text } = atoms[at];
  const after = atoms[at + 1];
  // "24vac/dc" takes either.
  const either = after?.text === "/" && /^v?[ad]c$/.test(atoms[at + 2]?.text ?? "");
  if (text === "vdc" || text === "vac") return { key: "volts", next: at + 1, ...(!either && { current: text === "vdc" ? "DC" : "AC" }) };
  return near(after) && after.text === "dc" ? { key: "volts", next: at + 2, current: "DC" } : { key: "volts", next: at + 1 };
}

/**
 * "3/4 PT" is a pipe thread, the 77 of "yellow 77 qt" and the 5 of "rectorseal 5
 * pint" are names, and "2 quart" is two of the quart.
 */
const isFewQuarts = (value: string, word: string): boolean =>
  value.includes("/") ? word !== "pt" : Number(value) <= 24 && (value === "1" || (word !== "quart" && word !== "pint"));

/** What the word after a number says it measures, unless the number makes no sense of it. */
function labelAt(atoms: Atom[], at: number, value: string, raw: string): Label | null {
  const label = labelWord(atoms, at, raw);
  // "2 phase loss monitors" are two of them.
  if (label?.key === "phase" && !/^[13]$/.test(value)) return null;
  // The 1 in "16x20x1 MERV 8" is an inch.
  if (label?.key === "merv" && !(Number(value) >= 4)) return null;
  if (!label && isProperFraction(value) && near(atoms[at]) && atoms[at].text === "a") {
    const whole = labelWord(atoms, at + 1, raw);
    return whole && isLiquid(whole.key) ? whole : null;
  }
  if ((label?.key === "pints" || label?.key === "quarts") && !isFewQuarts(value, atoms[label.next - 1].text)) return null;
  // A flange has 2 or 4 of them. "4 bolt cutters" are tools.
  if (label?.key === "bolts" && (!/^[234]$/.test(value) || atoms[label.next]?.text.startsWith("cutter"))) return null;
  // A condenser fan has 2 to 6 of them. "3 blade fuses" are fuses.
  if (label?.key === "blades" && (!/^[2-6]$/.test(value) || /^(?:fuses?|switch|disconnects?|terminals?)$/.test(atoms[label.next]?.text ?? ""))) return null;
  // "4 uf 12-2" and "12-2 uf" are cable.
  return atoms[at]?.text === "uf" && (isCable(atoms, at + 1) || pairKind(value) === "cable") ? null : label;
}

const PANEL = /^(?:panels?|panelboards?|loadcenters?|cent(?:er|re)s?)$/;
/** How far from a figure the word "panel" may stand. */
const PANEL_REACH = 14;

/** The "sp" of "30SP/60CIR" and of "panel 200a 40sp" are spaces. Behind a breaker it is single pole. */
const isSpaces = (atoms: Atom[], at: number): boolean =>
  (atoms[at + 1]?.text === "/" && LABEL_OF.get(atoms[at + 3]?.text ?? "") === "circuits") ||
  atoms.slice(Math.max(0, at - PANEL_REACH), at + PANEL_REACH).some(({ text }) => PANEL.test(text));

function labelWord(atoms: Atom[], at: number, raw: string): Label | null {
  let j = at;
  if (near(atoms[j], TOUCHING) && atoms[j].text === "-" && near(atoms[j + 1], TOUCHING)) j++;
  const atom = atoms[j];
  if (!near(atom)) return null;
  // "4 V8043E1012" is four of a part, not 4 volts. "4 V-belts" neither.
  if (atom.gap > TOUCHING && near(atoms[j + 1], TOUCHING) && (atoms[j + 1].kind === "number" || (atom.text === "v" && atoms[j + 1].text === "-"))) return null;
  // "20 cu in", "16 cubic inch", "20 cu. in."
  if (atom.text === "cu" || atom.text === "cubic") {
    const inch = atoms[j + 1]?.text === "." ? j + 2 : j + 1;
    return near(atoms[inch]) && /^(?:in|inch|inches)$/.test(atoms[inch].text) ? { key: "cubic", next: inch + 1 } : null;
  }
  if (atom.text === "fl" && near(atoms[j + 1]) && atoms[j + 1].text === "oz") return { key: "ounces", next: j + 2 };
  if (atom.text === "sp" && isSpaces(atoms, j)) return { key: "spaces", next: j + 1 };
  const key = LABEL_OF.get(atom.text);
  if (!key) return null;
  // A lone letter has to touch the number or be a capital: "20a", "20 A", but not "20 a day".
  const isVolts = atom.text === "v" && near(atoms[j + 1]) && /^[ad]c$/.test(atoms[j + 1].text);
  if (atom.text.length === 1 && atom.text !== "%" && atom.gap !== TOUCHING && !isUpper(raw, atom) && !isVolts) return null;
  // "12/2 w/ground" is with, not watts.
  if (atom.text === "w" && near(atoms[j + 1], TOUCHING) && atoms[j + 1].text === "/") return null;
  return key === "volts" ? voltsAt(atoms, j) : { key, next: j + 1 };
}

/** The atom after an inch mark, or the same place when there is none. */
function pastInches(atoms: Atom[], at: number, value: string): number {
  const atom = atoms[at];
  if (!near(atom)) return at;
  if (INCHES.has(atom.text)) return at + 1;
  if (atom.text === "'" && near(atoms[at + 1], TOUCHING) && atoms[at + 1].text === "'") return at + 2;
  if (atom.text !== "in") return at;
  // "3/4 in emt", "4in" and "36 in thermocouple" are inches. "12 in stock" and "12 in white" are not.
  const after = atoms[at + 1];
  const named = near(after) && (meaningsOf(after.text) ?? []).some((m) => !m.startsWith("@"));
  return atom.gap === TOUCHING || value.includes("/") || named ? at + (after?.text === "." ? 2 : 1) : at;
}

const isFoot = (atom: Atom | undefined) =>
  near(atom) && (atom.text === "'" || atom.text === "ft" || atom.text === "feet" || atom.text === "foot");

const sizeValue = (value: string) => asFraction(value) ?? value;

/** The far side of a dimension: a number that is not itself amps, feet or anything else. */
function sideAt(atoms: Atom[], at: number, raw: string): NumberRead | null {
  if (!near(atoms[at])) return null;
  const read = spokenSize(atoms, at) ?? readNumber(atoms, at);
  if (!read || labelAt(atoms, read.next, read.value, raw) || isFoot(atoms[read.next])) return null;
  return read;
}

const BENDS = new Set(["45", "90"]);

/** "20x25x1", "1/4 x 3", "4 by 4 by 2". */
function dimensionsAt(atoms: Atom[], first: string, after: number, raw: string, loose: boolean): Figure | null {
  const sides = [first];
  let next = pastInches(atoms, after, first);
  while (sides.length < 3 && near(atoms[next]) && ACROSS.has(atoms[next].text)) {
    const side = sideAt(atoms, next + 1, raw);
    if (!side) break;
    sides.push(sizeValue(side.value));
    next = pastInches(atoms, side.next, side.value);
  }
  if (sides.length < 2) return null;
  // "404 x2" at the end of a row is two of them.
  const [mark, times] = [atoms[after], atoms[after + 1]];
  if (sides.length === 2 && Number(first) >= 20 && mark.gap === SPACED && near(times, TOUCHING) && Number(sides[1]) <= 12 && !near(atoms[next], SPACED)) return null;
  // "7.5 mfd oval 440 x 4" is four of them. Nothing measures 440 by 4.
  // The same goes for the bend of "3/4 pvc 90 x 12".
  if (sides.length === 2 && (SUPPLIES.has(Number(first)) || BENDS.has(first)) && Number.isInteger(Number(sides[1]))) return null;
  const value = sides.join("x");
  const turned = [sides[1], sides[0], ...sides.slice(2)].join("x");
  const means = [attribute("dims", value), attribute("dims", turned)];
  // "1/4-20x1" also answers to "1/4x1".
  if (/^\d+\/\d+-\d+x/.test(value)) means.push(attribute("dims", value.replace(/-\d+x/, "x")));
  return { next, labelled: true, means, value, n: NaN, spoken: false, loose };
}

/** "12-2", "45+5", "208-230", "2-2-2-4": numbers that belong together. */
function chainAt(atoms: Atom[], first: NumberRead): { value: string; links: string[]; next: number } | null {
  const links = [first.value];
  let next = first.next;
  while (links.length < 6) {
    const sign = atoms[next];
    const number = atoms[next + 1];
    if (!near(sign) || !near(number) || number.kind !== "number" || number.text.includes(",")) break;
    const dashed = sign.text === "-" && sign.gap === TOUCHING && number.gap === TOUCHING;
    if (!dashed && !(sign.text === "+" && links.length === 1)) break;
    links.push(number.text);
    next += 2;
  }
  if (links.length < 2) return null;
  // 12-2 and 45-5 are pairs, the way they are printed: 12/2. 1-2 and 3-4 are ranges.
  const pair = links.length === 2 && Number(links[0]) >= 6 && !links[1].includes("/");
  return { value: links.join(pair ? "/" : "-"), links, next };
}

const CABLE_BEHIND = new Set(["romex", "romx", "mc", "nm", "nmb", "uf", "ufb", "ser", "seu", "so", "soow", "sjoow", "sj", "cable", "bx", "thermostat", "tstat", "stat", "w", "with"]);
/** Goods for a cable, and not the cable. */
const FOR_CABLE = /^(?:connectors?|clamps?|straps?|ties?|staples?|cutters?|strippers?)$/;
const CAPACITOR_BEHIND = new Set(["cap", "caps", "capacitor", "capacitors", "mfd", "mfds", "uf", "mic", "microfarad", "440", "370", "round", "oval", "dual"]);

/** "Twelve two romex", "45 five round 440", "45 and 5": a pair said without its slash. */
function saidPair(atoms: Atom[], first: NumberRead, raw: string): { value: string; links: string[]; next: number } | null {
  if (!/^\d{1,2}$/.test(first.value)) return null;
  const joined = near(atoms[first.next]) && /^(?:and|plus|slash|over)$/.test(atoms[first.next].text);
  const at = joined ? first.next + 1 : first.next;
  if (!near(atoms[at])) return null;
  const second = readNumber(atoms, at, false);
  if (!second || !/^\d{1,2}(?:\.5)?$/.test(second.value)) return null;
  const value = `${first.value}/${second.value}`;
  const kind = pairKind(value);
  if (!kind || (joined && kind === "cable" && atoms[first.next].text !== "slash")) return null;
  const label = labelAt(atoms, second.next, second.value, raw);
  if (label && label.key !== "mfd") return null;
  const behind: string[] = [];
  for (let j = second.next; near(atoms[j]) && behind.length < 4; j++) behind.push(atoms[j].text);
  const fits = kind === "cable" ? CABLE_BEHIND.has(behind[0]) && !FOR_CABLE.test(behind[1] ?? "") : behind.some((word) => CAPACITOR_BEHIND.has(word));
  return fits ? { value, links: [first.value, second.value], next: second.next } : null;
}

/** "12-2", "10/3": gauge and conductors. */
const isCable = (atoms: Atom[], at: number) =>
  near(atoms[at]) && /^(?:1[0248]|[68])(?:\/[2-4])?$/.test(atoms[at].text) && (atoms[at].text.includes("/") || (atoms[at + 1]?.text === "-" && near(atoms[at + 2], TOUCHING)));

/** Printed colour temperatures drop their zeros: 40K is 4000 K. */
const kelvin = (value: string) => (Number(value) < 100 ? String(Number(value) * 100) : value);

function factOf(key: LabelKey, value: string, links: string[]): Meaning[] {
  if (isLiquid(key)) {
    const ounces = ouncesOf(value, LIQUID[key]);
    return Number.isNaN(ounces) ? [numberKey(value)] : [attribute("holds", String(ounces)), numberKey(value)];
  }
  switch (key) {
    case "volts":
      return voltValues(value).flatMap((v) => [attribute("volts", v), attribute("coil", v)]);
    case "poles":
    case "phase":
      return [attribute(key, value)];
    case "kelvin":
      return [attribute(key, kelvin(value))];
    case "hp":
      // A motor "1/2-1/6 HP" covers both ends.
      return [...new Set([value, ...links])].flatMap((v) => [attribute(key, sizeValue(v)), numberKey(sizeValue(v))]);
    default:
      return [attribute(key, value), numberKey(value)];
  }
}

/** The 5 of "no. 5 pint" and "#5 qt" says which one, and not how much. */
const saysWhich = (atoms: Atom[], at: number): boolean =>
  near(atoms[at]) && /^(?:no|nr|nbr|num|number|numero|#)$/.test((atoms[at - 1]?.text === "." ? atoms[at - 2] : atoms[at - 1])?.text ?? "");

/** The number at an atom together with everything that belongs to it. */
export function figureAt(atoms: Atom[], at: number, raw: string): Figure | null {
  const hash = atoms[at].text === "#" && near(atoms[at + 1]) && atoms[at + 1].kind === "number";
  const from = hash ? at + 1 : at;
  const spelled = atoms[from].kind === "word" ? spelledOut(atoms, from) : null;
  if (spelled) return { ...spelled, labelled: false, means: [numberKey(spelled.value)], n: NaN, spoken: true, loose: false };
  const dozens = brokenDozen(atoms, from);
  if (dozens) return { ...dozens, labelled: false, means: [numberKey(dozens.value)] };
  const read = (hash ? null : spokenSize(atoms, from)) ?? readNumber(atoms, from);
  if (!read) return null;
  const { spoken, loose } = read;

  const chain = read.value.includes("-") ? null : (chainAt(atoms, read) ?? saidPair(atoms, read, raw));
  const isThread =
    chain !== null &&
    chain.links.length === 2 &&
    /^\d+$/.test(chain.links[1]) &&
    (isProperFraction(read.value) || MACHINE_THREADS.has(chain.links.join("/")));
  const lead = isThread ? chain.links.join("-") : sizeValue(read.value);
  const dimensions = dimensionsAt(atoms, isThread || !chain ? lead : read.value, chain ? chain.next : read.next, raw, loose);
  if (dimensions && (isThread || !chain)) return dimensions;

  const value = isThread ? lead : (chain?.value ?? read.value);
  const next = chain?.next ?? read.next;
  const isPair = chain !== null || (value.includes("/") && !isProperFraction(value) && !value.includes("-"));
  const n = isPair ? NaN : read.n;
  const done = (labelled: boolean, means: Meaning[], to: number, current?: Current): Figure => ({ next: to, labelled, means, value, n, spoken, loose, ...(current && { current }) });

  if (Number(value) > 100 && REFRIGERANTS.has(value) && near(atoms[next], TOUCHING) && /^[a-d]$/.test(atoms[next].text)) {
    return done(true, [coolant(value, atoms[next].text)], next + 1);
  }

  const labelled = labelAt(atoms, next, value, raw);
  const label = labelled && isLiquid(labelled.key) && saysWhich(atoms, from) ? null : labelled;
  const coil = label?.key === "volts" ? label.next : COIL_VOLTS.test(value) ? next : -1;
  if (near(atoms[coil]) && COIL.test(atoms[coil].text)) return done(true, voltValues(value).map((v) => attribute("coil", v)), coil + 1, label?.current);
  if (label) return done(true, factOf(label.key, value, chain?.links ?? []), label.next, label.current);
  // "1p20": the rating runs straight on from the poles.
  if (near(atoms[at], TOUCHING) && atoms[at - 1]?.text === "p" && atoms[at - 2]?.kind === "number") {
    return done(true, factOf("amps", value, []), next);
  }

  const inches = pastInches(atoms, next, value);
  if (inches > next || (near(atoms[next]) && ACROSS_IT.test(atoms[next].text) && Number(value) !== n)) {
    const size = sizeValue(value);
    const after = atoms[inches];
    if (near(after) && (after.text === "deep" || (after.text === "d" && after.gap === TOUCHING))) {
      return done(true, [attribute("deep", size), numberKey(size)], inches + 1);
    }
    return done(true, [attribute("size", size), numberKey(size)], inches);
  }
  if (hash) return done(true, [attribute("awg", value), numberKey(value)], next);
  const spellings = [value, asFraction(value), chain?.links.join("-"), chain?.links.join("/")];
  return done(isThread, [...new Set(spellings.filter((v) => v != null))].map(numberKey), next);
}

/** Facts that start with a word: "R-410A", "merv 8", "class RK5", "L5-30R". */
export function namedFactAt(atoms: Atom[], at: number): { next: number; means: Meaning[]; current?: Current } | null {
  const word = atoms[at].text;
  let j = at + 1;
  if (near(atoms[j]) && (atoms[j].text === "-" || atoms[j].text === ".")) j++;
  const after = atoms[j];
  if (!near(after)) return null;

  if (word === "r" && REFRIGERANTS.has(after.text)) {
    const letter = near(atoms[j + 1], TOUCHING) && /^[a-d]$/.test(atoms[j + 1].text) ? atoms[j + 1].text : "";
    return { next: letter ? j + 2 : j + 1, means: [coolant(after.text, letter)] };
  }
  const plate = !(near(atoms[at]) && atoms[at - 1]?.kind === "number") && after.kind === "number" ? PLATE[word] : undefined;
  if (plate !== undefined) {
    const read = readNumber(atoms, j)!;
    const { value, links, next } = chainAt(atoms, read) ?? { ...read, links: [] };
    return { next, means: plate === null ? [] : factOf(plate, value, links) };
  }
  const before = LABEL_BEFORE[word];
  if (before && after.kind === "number") {
    const { value, next } = readNumber(atoms, j)!;
    // "Size 20x25x1" is all three of them.
    if (before === "size" && near(atoms[next]) && ACROSS.has(atoms[next].text) && atoms[next + 1]?.kind === "number") return null;
    return { next, means: [attribute(before, value), numberKey(value)] };
  }
  if (COIL.test(word) && !(near(atoms[at]) && NAMES_COIL.test(atoms[at - 1]?.text ?? ""))) {
    const number = after.text === "de" || after.text === "of" ? atoms[j + 1] : after;
    if (near(number) && COIL_VOLTS.test(number.text)) {
      const at = atoms.indexOf(number, j);
      const { next, current } = near(atoms[at + 1]) && LABEL_OF.get(atoms[at + 1].text) === "volts" ? voltsAt(atoms, at + 1) : { next: at + 1, current: undefined };
      return { next, means: voltValues(number.text).map((v) => attribute("coil", v)), ...(current && { current }) };
    }
  }
  if ((word === "class" || word === "type" || word === "clase") && after.kind === "word" && after.text.length <= 6) {
    const digits = near(atoms[j + 1], TOUCHING) && atoms[j + 1].kind === "number" ? atoms[j + 1].text : "";
    const family = after.text + digits;
    return { next: digits ? j + 2 : j + 1, means: [attribute("family", family.toUpperCase()), family] };
  }
  return null;
}

/** Heating and cooling stages: "2H/1C", "3h2c", "3 heat 2 cool". */
export function stagesAt(atoms: Atom[], at: number): { next: number; means: Meaning[] } | null {
  const isStage = (i: number) => atoms[i]?.kind === "number" && /^[1-4]$/.test(atoms[i].text);
  /** The atom after what is staged, or 0. */
  const past = (i: number, letter: string, word: RegExp) => {
    const j = atoms[i]?.text === "-" && atoms[i].gap === TOUCHING ? i + 1 : i;
    const named = near(atoms[j]) && ((atoms[j].text === letter && atoms[j].gap === TOUCHING) || word.test(atoms[j].text));
    return named ? j + 1 : 0;
  };
  const heated = isStage(at) ? past(at + 1, "h", /^(?:heat|heating)$/) : 0;
  if (!heated) return null;
  const cool = near(atoms[heated]) && /^(?:[/,&]|and)$/.test(atoms[heated].text) ? heated + 1 : heated;
  if (!near(atoms[cool]) || !isStage(cool)) return null;
  const next = past(cool + 1, "c", /^(?:cool|cooling)$/);
  return next ? { next, means: [attribute("stages", `${atoms[at].text}H${atoms[cool].text}C`)] } : null;
}

const PLUG_SHAPES = new Set([1, 2, 5, 6, 7, 10, 14, 15, 18, 21, 22]);
const PLUG_RATINGS = new Set([15, 20, 30, 50, 60]);

/** NEMA configurations: "5-20R", "L14-30P". Without the letter only the pair is known. */
export function plugShapeAt(atoms: Atom[], at: number): { next: number; means: Meaning[] } | null {
  const locking = atoms[at].text === "l";
  const from = locking ? at + 1 : at;
  const [shape, dash, rating, end] = atoms.slice(from, from + 4);
  if (locking && !near(shape, TOUCHING)) return null;
  if (shape?.kind !== "number" || !near(dash, TOUCHING) || dash.text !== "-" || !near(rating, TOUCHING)) return null;
  if (!PLUG_SHAPES.has(Number(shape.text)) || !PLUG_RATINGS.has(Number(rating.text))) return null;
  const side = near(end, TOUCHING) && /^[rpc]$/.test(end.text) ? end.text : "";
  if (!side && !locking) return null;
  const pair = `${locking ? "L" : ""}${shape.text}-${rating.text}`;
  const means = [numberKey(pair)];
  if (side) means.unshift(attribute("code", `${pair}${side === "p" ? "P" : "R"}`));
  return { next: from + (side ? 4 : 3), means };
}

