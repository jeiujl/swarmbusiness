import type { Attrs, Sku } from "@/lib/types";
import { item, type Family, type OnHand, type Own } from "./build";

/** Pipe is bought by description, so sticks carry our own numbers. Fittings carry the maker's. */
const PIPE = { category: "conduit", kind: "conduit", leadDays: 3, listAt: 1.84 } as const;

const STICK = { qty: 10, unit: "FT", label: "10 ft stick" } as const;
const BOX = { qty: 100, unit: "EA", label: "box of 100" } as const;
const coil = (feet: number) => ({ qty: feet, unit: "FT", label: `${feet} ft coil` }) as const;

/** "1-1/4" as "125", the way pipe sizes run in part numbers. */
const SIZE_CODE: Record<string, string> = {
  "1/2": "050", "3/4": "075", "1": "100", "1-1/4": "125", "2": "200",
};

const sticks = (
  maker: Pick<Family, "code" | "brand">,
  prefix: string,
  material: string,
  printed: string,
  said: (size: string) => string[],
  rows: [size: string, cost: number, stock: OnHand, own?: Own][],
): Sku[] =>
  rows.map(([size, cost, stock, own]) =>
    item(
      { ...PIPE, ...maker, pack: STICK },
      `${prefix}-${SIZE_CODE[size]}`,
      `CONDUIT ${printed} ${size}" X 10FT`,
      { size, material, lengthFt: 10 },
      cost,
      stock,
      { aliases: said(size), ...own },
    ),
  );

/** Fittings that differ only by size. */
const fittings = (
  family: Family,
  attrs: Attrs,
  printed: (size: string) => string,
  said: (size: string) => string[],
  rows: [mpn: string, size: string, cost: number, stock: OnHand, own?: Own][],
): Sku[] =>
  rows.map(([mpn, size, cost, stock, own]) =>
    item(family, mpn, printed(size), { size, ...attrs }, cost, stock, { aliases: said(size), ...own }),
  );

const RACO = { code: "RAC", brand: "RACO", category: "conduit", leadDays: 3, listAt: 1.92 } as const;
const CARLON = { code: "CAR", brand: "Carlon", category: "conduit", leadDays: 4, listAt: 1.95 } as const;
const ARLINGTON = { code: "ARL", brand: "Arlington", category: "conduit", leadDays: 4, listAt: 1.9 } as const;
const CANTEX = { code: "CTX", brand: "Cantex", leadDays: 3 } as const;
const ALLIED = { code: "ALD", brand: "Allied Tube" } as const;
const EMT = { material: "EMT" } as const;
const PVC = { material: "PVC" } as const;

/** Boxes of 100, because that is how straps leave the shelf. */
const strap = (holes: 1 | 2, size: string, cost: number, stock: OnHand, own?: Own): Sku => {
  const word = holes === 1 ? "one" : "two";
  return item(
    { ...PIPE, code: "MIN", brand: "Minerallac", kind: `${word} hole strap`, uom: "BX", pack: BOX, listAt: 2.05 },
    `STR${holes}H-${SIZE_CODE[size]}`,
    `STRAP EMT ${size}" ${holes}-HOLE STEEL ZINC BX/100`,
    { size, ...EMT },
    cost,
    stock,
    { aliases: [`${size} ${word} hole strap`, `${size} ${holes} hole emt strap`, `${size} emt strap`], ...own },
  );
};

/** Raintight compression fits the same pipe and knockout, so it can always stand in for set screw. */
const compression = (mpn: string): Own => ({
  subs: [[`RAC-${mpn}`, "upgrade", "Same trade size for the same pipe. Compression instead of set screw, and raintight."]],
});

/** RACO makes the same fitting without the raintight listing, and people still write that number. */
const dry = (mpn: string): Own => ({ replaces: [["RACO", mpn]] });

export const CONDUIT: Sku[] = [
  ...sticks(ALLIED, "EMT", "EMT", "EMT GALV",
    (s) => [`${s} emt`, `${s} thinwall`, `${s} emt pipe`], [
      ["1/2", 4.38, [1243, 867, 412]],
      ["3/4", 7.46, [936, 618, 287]],
      ["1", 12.4, [421, 263, 138]],
      ["1-1/4", 19.95, [128, 74, 39]],
      ["2", 30.35, [112, 68, 34]],
    ]),

  ...fittings({ ...RACO, kind: "set screw connector" }, EMT,
    (s) => `CONNECTOR EMT ${s}" SET SCREW STEEL INSULATED THROAT`,
    (s) => [`${s} emt connector`, `${s} set screw connector`, `${s} ss conn`], [
      ["2122", "1/2", 0.49, [1870, 1124, 596], compression("2902RT")],
      ["2123", "3/4", 0.78, [1312, 845, 433], compression("2903RT")],
      ["2124", "1", 1.36, [488, 291, 167], compression("2904RT")],
      ["2125", "1-1/4", 2.71, [86, 53, 31]],
      ["2128", "2", 5.62, [74, 42, 18]],
    ]),
  ...fittings({ ...RACO, kind: "set screw coupling" }, EMT,
    (s) => `COUPLING EMT ${s}" SET SCREW STEEL`,
    (s) => [`${s} emt coupling`, `${s} set screw coupling`, `${s} ss coup`], [
      ["2022", "1/2", 0.44, [2215, 1390, 712], compression("2922RT")],
      ["2023", "3/4", 0.71, [1586, 973, 508], compression("2923RT")],
      ["2024", "1", 1.21, [534, 318, 172], compression("2924RT")],
      ["2025", "1-1/4", 2.38, [0, 0, 0]],
      ["2028", "2", 4.94, [83, 51, 22]],
    ]),
  ...fittings({ ...RACO, kind: "compression connector" }, EMT,
    (s) => `CONNECTOR EMT ${s}" COMPRESSION STEEL RAINTIGHT`,
    (s) => [`${s} compression connector`, `${s} emt compression conn`, `${s} raintight connector`], [
      ["2902RT", "1/2", 1.12, [365, 184, 97], dry("2902")],
      ["2903RT", "3/4", 1.64, [278, 156, 83], dry("2903")],
      ["2904RT", "1", 2.46, [92, 54, 27], dry("2904")],
    ]),
  ...fittings({ ...RACO, kind: "compression coupling" }, EMT,
    (s) => `COUPLING EMT ${s}" COMPRESSION STEEL RAINTIGHT`,
    (s) => [`${s} compression coupling`, `${s} emt compression coup`, `${s} raintight coupling`], [
      ["2922RT", "1/2", 1.28, [342, 171, 88], dry("2922")],
      ["2923RT", "3/4", 1.82, [251, 133, 0], dry("2923")],
      ["2924RT", "1", 2.71, [86, 49, 22], dry("2924")],
    ]),
  ...fittings({ ...PIPE, ...ALLIED, kind: "conduit elbow" }, EMT,
    (s) => `ELBOW EMT ${s}" 90 DEG STD RADIUS`,
    (s) => [`${s} emt 90`, `${s} emt elbow`, `${s} emt sweep`], [
      ["EL90-EMT-125", "1-1/4", 8.15, [26, 17, 9]],
      ["EL90-EMT-200", "2", 16.4, [21, 14, 6]],
    ]),
  strap(1, "1/2", 7.35, [44, 27, 19]),
  strap(1, "3/4", 9.9, [38, 21, 14], {
    subs: [["MIN-STR2H-075", "upgrade", "Same pipe size and box count with two screw holes instead of one."]],
  }),
  strap(1, "1", 15.8, [16, 11, 7]),
  strap(2, "3/4", 12.6, [9, 0, 5]),

  ...sticks({ code: "CTX", brand: "Cantex" }, "PVC40", "PVC", "PVC SCH 40",
    (s) => [`${s} pvc`, `${s} sch 40 pvc`, `${s} pvc conduit`], [
      ["3/4", 3.81, [462, 214, 306]],
      ["1", 5.57, [268, 139, 187]],
      ["2", 11.95, [146, 63, 91], {
        subs: [["CTX-PVC80-200", "upgrade",
          "Schedule 80 takes the same fittings with a heavier wall. The inside is smaller, so check fill."]],
      }],
    ]),
  item({ ...PIPE, ...CANTEX, pack: STICK }, "PVC80-200", `CONDUIT PVC SCH 80 2" X 10FT`,
    { size: "2", ...PVC, lengthFt: 10 }, 18.6, [31, 12, 24], {
      aliases: ["2 sch 80 pvc", "2 schedule 80", "2 inch riser pipe"],
    }),
  ...fittings({ ...CARLON, kind: "pvc coupling" }, PVC,
    (s) => `COUPLING PVC ${s}" SCH 40 SOLVENT WELD`,
    (s) => [`${s} pvc coupling`, `${s} pvc coup`], [
      ["E940E", "3/4", 0.41, [612, 285, 394]],
      ["E940F", "1", 0.63, [347, 168, 226]],
      ["E940J", "2", 1.52, [128, 59, 83]],
    ]),
  ...fittings({ ...CARLON, kind: "male adapter" }, PVC,
    (s) => `ADAPTER PVC ${s}" MALE TERMINAL SCH 40`,
    (s) => [`${s} pvc male adapter`, `${s} pvc ta`, `${s} pvc connector`], [
      ["E943E", "3/4", 0.52, [534, 247, 351]],
      ["E943F", "1", 0.79, [296, 141, 193]],
      ["E943J", "2", 1.88, [97, 0, 64]],
    ]),
  ...fittings({ ...CARLON, kind: "conduit body" }, PVC,
    (s) => `CONDUIT BODY LB PVC ${s}" W/COVER AND GASKET`,
    (s) => [`${s} pvc lb`, `${s} plastic lb`], [
      ["E986E", "3/4", 3.42, [88, 34, 52]],
      ["E986F", "1", 4.36, [57, 21, 38]],
      ["E986J", "2", 9.85, [24, 9, 17]],
    ]),
  ...fittings({ ...PIPE, ...CANTEX, kind: "conduit elbow" }, PVC,
    (s) => `ELBOW PVC ${s}" 90 DEG SCH 40 STD RADIUS`,
    (s) => [`${s} pvc 90`, `${s} pvc elbow`, `${s} pvc sweep`], [
      ["EL90-PVC-075", "3/4", 1.42, [176, 81, 119]],
      ["EL90-PVC-100", "1", 1.94, [114, 52, 78]],
      ["EL90-PVC-200", "2", 4.75, [69, 27, 46]],
    ]),

  ...sticks({ code: "WHT", brand: "Wheatland Tube" }, "RMC", "RMC", "RIGID GALV",
    (s) => [`${s} rigid`, `${s} rmc`, `${s} grc`, `${s} heavywall`], [
      ["3/4", 21.6, [64, 38, 17]],
      ["1", 33.4, [41, 22, 11]],
      ["2", 72.5, [23, 9, 0]],
    ]),
  ...fittings(
    { ...PIPE, code: "CRH", brand: "Crouse-Hinds", kind: "conduit body", leadDays: 6, listAt: 2.1 },
    { material: "RMC" },
    (s) => `CONDUIT BODY LB FORM 7 ${s}" IRON THREADED`,
    (s) => [`${s} rigid lb`, `${s} threaded lb`, `${s} iron lb`], [
      ["LB27", "3/4", 11.85, [22, 15, 4]],
      ["LB37", "1", 17.3, [0, 0, 0]],
    ]),

  ...fittings(
    { ...PIPE, code: "AFC", brand: "AFC Cable", kind: "flexible conduit", uom: "RL", pack: coil(100), leadDays: 4 },
    { material: "steel", lengthFt: 100 },
    (s) => `CONDUIT FLEX STEEL ${s}" REDUCED WALL 100FT`,
    (s) => [`${s} greenfield`, `${s} flex`, `${s} fmc`], [
      ["FMC-050-100", "1/2", 47.5, [18, 11, 6]],
      ["FMC-075-100", "3/4", 66.8, [9, 7, 3]],
    ]),
  ...fittings(
    { ...PIPE, code: "ELF", brand: "Electri-Flex", kind: "liquidtight conduit", uom: "RL", pack: coil(100), leadDays: 5 },
    { color: "gray", lengthFt: 100 },
    (s) => `CONDUIT LIQUIDTIGHT FLEX LFMC ${s}" GRAY 100FT`,
    (s) => [`${s} sealtite`, `${s} liquidtight`, `${s} liquid tight flex`, `${s} lfmc`], [
      ["LFMC-050-100", "1/2", 92.4, [14, 8, 5]],
      ["LFMC-075-100", "3/4", 131, [8, 5, 2]],
      ["LFMC-100-100", "1", 204, [0, 0, 0]],
    ]),
  ...fittings({ ...ARLINGTON, kind: "liquidtight connector" }, {},
    (s) => `CONNECTOR LIQUIDTIGHT ${s}" STRAIGHT ZINC DIECAST`,
    (s) => [`${s} sealtite connector`, `${s} straight sealtite connector`, `${s} liquidtight connector`, `${s} lt straight`], [
      ["LT50", "1/2", 1.86, [216, 124, 73]],
      ["LT75", "3/4", 2.74, [137, 82, 41]],
      ["LT100", "1", 4.65, [0, 0, 0]],
    ]),
  ...fittings({ ...ARLINGTON, kind: "liquidtight 90 connector" }, {},
    (s) => `CONNECTOR LIQUIDTIGHT ${s}" 90 DEG ZINC DIECAST`,
    (s) => [`${s} sealtite 90`, `${s} 90 sealtite connector`, `${s} liquidtight 90`, `${s} lt 90`], [
      ["LT9050", "1/2", 2.63, [168, 91, 57]],
      ["LT9075", "3/4", 3.98, [94, 58, 26]],
    ]),
  item({ ...ARLINGTON, kind: "nm connector", uom: "BX", pack: BOX }, "NM94", `CONNECTOR NM CABLE 3/8" PUSH-IN BLACK PLASTIC BX/100`,
    { size: "3/8", color: "black" }, 17.4, [31, 18, 22], {
      aliases: ["romex connector", "black button connector", "3/8 plastic romex connector"],
    }),
  item({ ...ARLINGTON, kind: "mc connector" }, "38AST", `CONNECTOR MC/AC CABLE 3/8" SNAP2IT INSULATED`,
    { size: "3/8" }, 0.86, [742, 1186, 153], {
      aliases: ["3/8 mc connector", "snap in mc connector", "mc connector"],
    }),
];
