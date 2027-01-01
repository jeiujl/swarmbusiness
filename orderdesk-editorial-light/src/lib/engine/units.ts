import type { Uom } from "@/lib/types";

/** How a quantity is counted: our selling units, and the words that stand for a number of them. A load is a pallet and the like. */
export type Unit = Uom | "STICK" | "CAN" | "DRUM" | "PAIL" | "GAL" | "QT" | "PT" | "SET" | "DOZEN" | "GROSS" | "HUNDRED" | "THOUSAND" | "LOAD";

const WRITTEN: Record<Exclude<Unit, "LOAD">, string> = {
  EA: "ea each pc pcs pce pces piece pieces pza pzas pieza piezas unidad unidades un cada",
  FT: "ft foot feet fts lf pie pies footage footer footers",
  RL: "roll rolls rl rls rollo rollos reel reels spool spools coil coils carrete carretes",
  BX: "box boxes bx bxs caja cajas carton cartons ctn ctns",
  PK: "pack packs pk pks pkg pkgs package packages paquete paquetes",
  CS: "case cases cs",
  CYL: "cylinder cylinders cyl cyls jug jugs tank tanks bottle bottles cilindro cilindros",
  BG: "bag bags bg bgs bolsa bolsas",
  PR: "pair pairs pr prs par pares",
  LB: "lb lbs pound pounds libra libras",
  STICK: "stick sticks stk stks length lengths lgth lgths len joint joints jt jts bar bars tramo tramos stix",
  CAN: "can cans tube tubes jar jars lata latas",
  DRUM: "drum drums barrel barrels tambo tambos",
  PAIL: "bucket buckets pail pails cubeta cubetas",
  GAL: "gallon gallons gal gals galon galones",
  QT: "quart quarts qt qts",
  PT: "pint pints pt pts",
  SET: "set sets kit kits juego juegos",
  DOZEN: "dozen dozens doz dz docena docenas",
  GROSS: "gross",
  HUNDRED: "hundred",
  THOUSAND: "thousand",
};

const UNITS = new Map<string, Unit>(
  Object.entries(WRITTEN).flatMap(([unit, words]) =>
    words.split(" ").map((word) => [word, unit as Unit] as const),
  ),
);

export const unitOf = (word: string): Unit | null => UNITS.get(word) ?? null;

/** What only a printed list calls a unit: C and M are a hundred and a thousand, of pieces or of feet. */
const PRINTED: Record<string, Unit> = { c: "HUNDRED", cft: "HUNDRED", clf: "HUNDRED", m: "THOUSAND", mft: "THOUSAND", mlf: "THOUSAND" };
export const printedUnit = (word: string): Unit | null => PRINTED[word] ?? unitOf(word);
/** Short forms that name no goods: the "BOX" of "BOX 4SQ DEEP" is the thing itself, and "BX" never is. */
const SHORT = new Set("ea pc pcs bx bxs cs rl rls pk pks pkg pkgs ctn ctns pr prs dz doz ft lf bg bgs cyl cft clf mft mlf c m".split(" "));
export const isShortUnit = (word: string): boolean => SHORT.has(word);

/** Fluid ounces in what liquids are sold by, so that a gallon can be held against a quart. */
const OUNCES: Partial<Record<Unit, number>> = { GAL: 128, QT: 32, PT: 16 };
export const ouncesIn = (unit: Unit | null): number | null => (unit && OUNCES[unit]) ?? null;

/** Units that stand for a number of single pieces. */
export const TIMES: Partial<Record<Unit, number>> = {
  DOZEN: 12,
  GROSS: 144,
  HUNDRED: 100,
  THOUSAND: 1000,
};

/** One and many, for sentences. */
const SPOKEN: Partial<Record<Unit, [one: string, many: string]>> = {
  EA: ["piece", "pieces"],
  FT: ["ft", "ft"],
  RL: ["roll", "rolls"],
  BX: ["box", "boxes"],
  PK: ["pack", "packs"],
  CS: ["case", "cases"],
  CYL: ["cylinder", "cylinders"],
  BG: ["bag", "bags"],
  PR: ["pair", "pairs"],
  LB: ["lb", "lb"],
  STICK: ["stick", "sticks"],
  CAN: ["can", "cans"],
  DRUM: ["drum", "drums"],
  PAIL: ["bucket", "buckets"],
  GAL: ["gallon", "gallons"],
  QT: ["quart", "quarts"],
  PT: ["pint", "pints"],
  SET: ["set", "sets"],
  LOAD: ["pallet", "pallets"],
  HUNDRED: ["hundred", "hundred"],
  THOUSAND: ["thousand", "thousand"],
};

/** Lengths and weights are counts only when nothing better is in sight. */
export const isMeasure = (unit: Unit | null) => unit === "FT" || unit === "LB";

export const unitWord = (unit: Unit, n: number): string => {
  const [one, many] = SPOKEN[unit] ?? ["piece", "pieces"];
  return n === 1 ? one : many;
};
