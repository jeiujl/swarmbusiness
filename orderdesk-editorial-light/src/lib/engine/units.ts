import type { Uom } from "@/lib/types";

/** How a quantity is counted: our selling units, and the words that stand for a number of them. */
export type Unit = Uom | "STICK" | "CAN" | "SET" | "DOZEN" | "GROSS" | "HUNDRED" | "THOUSAND";

const WRITTEN: Record<Unit, string> = {
  EA: "ea each pc pcs pce pces piece pieces pza pzas pieza piezas unidad unidades un cada",
  FT: "ft foot feet fts lf pie pies footage",
  RL: "roll rolls rl rls rollo rollos reel reels spool spools coil coils carrete carretes",
  BX: "box boxes bx bxs caja cajas carton cartons ctn ctns",
  PK: "pack packs pk pks pkg pkgs package packages paquete paquetes",
  CS: "case cases cs",
  CYL: "cylinder cylinders cyl cyls jug jugs tank tanks bottle bottles drum drums cilindro cilindros tambo tambos",
  BG: "bag bags bg bgs bolsa bolsas",
  PR: "pair pairs pr prs par pares",
  LB: "lb lbs pound pounds libra libras",
  STICK: "stick sticks stk stks length lengths lgth lgths len joint joints jt jts bar bars tramo tramos stix",
  CAN: "can cans tube tubes jar jars gallon gallons gal gals lata latas",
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
  SET: ["set", "sets"],
};

export const unitWord = (unit: Unit, n: number): string => {
  const [one, many] = SPOKEN[unit] ?? ["piece", "pieces"];
  return n === 1 ? one : many;
};
