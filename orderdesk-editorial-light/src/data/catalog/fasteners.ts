import type { Sku } from "@/lib/types";
import { shelf } from "./build";

const BLINE = { category: "fasteners", code: "BLI", brand: "B-Line", leadDays: 4, listAt: 2.32 } as const;
/** Rod, screws and anchors are bought by size and count, so the numbers are ours. */
const DOTTIE = { category: "fasteners", code: "DOT", brand: "L.H. Dottie", leadDays: 3, listAt: 2.45 } as const;
const RED_HEAD = { category: "fasteners", code: "RDH", brand: "Red Head", leadDays: 5, listAt: 2.36 } as const;
const TAPCON = { category: "fasteners", code: "TAP", brand: "Tapcon", leadDays: 5, listAt: 2.36 } as const;
const IDEAL = { category: "fasteners", code: "IDL", brand: "Ideal", leadDays: 3, listAt: 2.3 } as const;
const WAGO = { category: "fasteners", code: "WAG", brand: "Wago", leadDays: 5, listAt: 2.24 } as const;

const boxOf = (qty: number) => ({ uom: "BX", pack: { qty, unit: "EA", label: `box of ${qty}` } }) as const;
const TEN_FEET = { pack: { qty: 10, unit: "FT", label: "10 ft length" } } as const;
const ZINC = { material: "zinc" } as const;
const GALV = { material: "galvanized" } as const;

export const FASTENERS: Sku[] = [
  ...shelf(BLINE, [
    ["B22SH-120GLV", "strut", `STRUT CHANNEL SLOTTED 1-5/8" X 1-5/8" 12GA X 10FT GALV`, { ...GALV, dims: "1-5/8x1-5/8", lengthFt: 10 }, 27.6,
      [74, 58, 33], ["1-5/8 strut", "deep strut slotted", "full height unistrut", "p1000t strut"],
      { ...TEN_FEET, replaces: [["Unistrut", "P1000T-10PG"]] }],
    ["B54SH-120GLV", "strut", `STRUT CHANNEL SLOTTED 1-5/8" X 13/16" 14GA X 10FT GALV`, { ...GALV, dims: "1-5/8x13/16", lengthFt: 10 }, 16.9,
      [91, 76, 41], ["13/16 strut", "shallow strut slotted", "half height unistrut"], {
        ...TEN_FEET,
        subs: [["BLI-B22SH-120GLV", "upgrade", "Full height strut in heavier steel. It hangs 13/16 in lower, so check the clearance."]],
        replaces: [["Unistrut", "P4100T-10PG"]],
      }],
    ["N224ZN", "spring nut", "SPRING NUT STRUT 1/4-20 ZINC", { ...ZINC, size: "1/4" }, 0.71, [412, 286, 193],
      ["1/4 spring nut", "1/4-20 strut nut"]],
    ["N228ZN", "spring nut", "SPRING NUT STRUT 3/8-16 ZINC", { ...ZINC, size: "3/8" }, 0.78, [683, 519, 274],
      ["3/8 spring nut", "3/8-16 strut nut"]],
    ["N225ZN", "spring nut", "SPRING NUT STRUT 1/2-13 ZINC", { ...ZINC, size: "1/2" }, 0.92, [367, 241, 148],
      ["1/2 spring nut", "1/2-13 strut nut"]],
  ]),
  ...shelf(DOTTIE, [
    ["STS-050-EMT", "strut strap", `STRAP STRUT 1/2" EMT 2 PIECE ZINC`, { ...ZINC, size: "1/2" }, 0.74, [348, 227, 161],
      ["1/2 emt strut clamp", "1/2 strut strap", "1/2 emt unistrut strap"]],
    ["STS-075-EMT", "strut strap", `STRAP STRUT 3/4" EMT 2 PIECE ZINC`, { ...ZINC, size: "3/4" }, 0.79, [426, 312, 187],
      ["3/4 emt strut clamp", "3/4 strut strap", "3/4 emt unistrut strap"]],
    ["STS-100-EMT", "strut strap", `STRAP STRUT 1" EMT 2 PIECE ZINC`, { ...ZINC, size: "1" }, 0.91, [274, 196, 0],
      ["1 emt strut clamp", "1 strut strap", "1 emt unistrut strap"]],
    ["ATR-038-10", "threaded rod", `THREADED ROD 3/8-16 X 10FT ZINC`, { ...ZINC, size: "3/8", lengthFt: 10 }, 5.85, [138, 94, 67],
      ["3/8 all thread", "3/8 rod 10 ft", "3/8 threaded rod"], TEN_FEET],
    ["ATR-050-10", "threaded rod", `THREADED ROD 1/2-13 X 10FT ZINC`, { ...ZINC, size: "1/2", lengthFt: 10 }, 10.7, [52, 37, 29],
      ["1/2 all thread", "1/2 rod 10 ft", "1/2 threaded rod"], TEN_FEET],
    ["HN-038", "hex nut", `HEX NUT 3/8-16 ZINC BX/100`, { ...ZINC, size: "3/8" }, 5.6, [47, 33, 26],
      ["3/8 hex nuts", "3/8 nuts for all thread"], boxOf(100)],
    ["FW-038-112", "fender washer", `FENDER WASHER 3/8" X 1-1/2" OD ZINC BX/100`, { ...ZINC, size: "3/8", dims: "3/8x1-1/2" }, 8.9, [39, 24, 18],
      ["3/8 fender washers"], boxOf(100)],
    ["TB-316-3", "toggle bolt", `TOGGLE BOLT 3/16" X 3" ROUND HEAD BX/50`, { ...ZINC, dims: "3/16x3" }, 14.8, [16, 9, 11],
      ["3/16 toggle bolts", "3/16 x 3 toggles"], boxOf(50)],
    ["SDS-8-12", "self drilling screw", `SCREW SELF DRILLING #8 X 1/2" HEX WASHER HEAD ZINC BX/100`, { ...ZINC, dims: "8x1/2" }, 4.35, [88, 61, 54],
      ["zip screws", "#8 x 1/2 zip screws", "sheet metal zips"], boxOf(100)],
    ["SDS-10-34", "self drilling screw", `SCREW SELF DRILLING #10 X 3/4" HEX WASHER HEAD ZINC BX/100`, { ...ZINC, dims: "10x3/4" }, 5.7, [73, 52, 46],
      ["#10 x 3/4 tek screws", "10 x 3/4 self tappers"], boxOf(100)],
    ["BC-038", "beam clamp", `BEAM CLAMP 3/8-16 ROD ZINC`, { ...ZINC, size: "3/8" }, 1.96, [184, 127, 73], ["3/8 beam clamp", "c clamp for 3/8 rod"]],
  ]),
  ...shelf(TAPCON, [
    ["HWH-316-114", "concrete screw", `CONCRETE SCREW 3/16" X 1-1/4" HEX WASHER HEAD BX/100`, { dims: "3/16x1-1/4" }, 14.6, [28, 19, 23],
      ["3/16 tapcons", "3/16 x 1-1/4 tapcon"], boxOf(100)],
    ["HWH-14-134", "concrete screw", `CONCRETE SCREW 1/4" X 1-3/4" HEX WASHER HEAD BX/100`, { dims: "1/4x1-3/4" }, 18.9, [35, 22, 27],
      ["1/4 tapcons", "1/4 x 1-3/4 tapcon"], boxOf(100)],
  ]),
  ...shelf(RED_HEAD, [
    ["WS-3830", "wedge anchor", `WEDGE ANCHOR TRUBOLT 3/8" X 3" ZINC BX/50`, { ...ZINC, dims: "3/8x3" }, 27.4, [19, 14, 16],
      ["3/8 wedge anchors", "3/8 x 3 wedge"], boxOf(50)],
    ["WS-1236", "wedge anchor", `WEDGE ANCHOR TRUBOLT 1/2" X 3-3/4" ZINC BX/25`, { ...ZINC, dims: "1/2x3-3/4" }, 25.8, [0, 0, 0],
      ["1/2 wedge anchors", "1/2 x 3-3/4 wedge"], boxOf(25)],
    ["RM-38", "drop-in anchor", `DROP-IN ANCHOR MULTI-SET II 3/8-16 STEEL ZINC BX/50`, { ...ZINC, size: "3/8" }, 23.2, [22, 17, 9],
      ["3/8 drop ins", "drop in anchors 3/8"], boxOf(50)],
  ]),
  ...shelf(IDEAL, [
    ["30-073", "wire nut", "WIRE CONNECTOR WIRE-NUT 73B ORANGE BX/100", { color: "orange" }, 9.4, [58, 43, 31],
      ["orange wire nuts", "orange wirenuts"], boxOf(100)],
    ["30-074", "wire nut", "WIRE CONNECTOR WIRE-NUT 74B YELLOW BX/100", { color: "yellow" }, 10.6, [96, 71, 52],
      ["yellow wire nuts", "yellow wirenuts"], boxOf(100)],
    ["30-076", "wire nut", "WIRE CONNECTOR WIRE-NUT 76B RED BX/100", { color: "red" }, 12.8, [81, 64, 47],
      ["red wire nuts", "red wirenuts"], {
        ...boxOf(100),
        subs: [["IDL-30-452", "equivalent", "Wings for an easier turn and room for up to four #10. Check the chart on the box for mixed sizes."]],
      }],
    ["30-452", "wire nut", "WIRE CONNECTOR WING-NUT 452 RED BX/100", { color: "red" }, 14.2, [67, 49, 38],
      ["red wing nuts", "red winged wire nuts"], boxOf(100)],
  ]),
  ...shelf(WAGO, [
    ["221-412", "lever nut", "WIRE CONNECTOR LEVER-NUT 2 CONDUCTOR 24-12AWG CLEAR BX/100", { color: "clear" }, 32.6, [27, 18, 12],
      ["2 port wago", "wago 2 wire"], boxOf(100)],
    ["221-413", "lever nut", "WIRE CONNECTOR LEVER-NUT 3 CONDUCTOR 24-12AWG CLEAR BX/50", { color: "clear" }, 22.8, [34, 25, 16],
      ["3 port wago", "wago 3 wire"], boxOf(50)],
    ["221-415", "lever nut", "WIRE CONNECTOR LEVER-NUT 5 CONDUCTOR 24-12AWG CLEAR BX/25", { color: "clear" }, 17.4, [31, 21, 14],
      ["5 port wago", "wago 5 wire"], boxOf(25)],
  ]),
];
