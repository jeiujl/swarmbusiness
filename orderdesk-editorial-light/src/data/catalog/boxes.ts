import type { Sku } from "@/lib/types";
import { shelf, type Family, type Row } from "./build";

const boxes = (maker: Pick<Family, "code" | "brand" | "leadDays" | "listAt">, shared: object, rows: Row[]): Sku[] =>
  shelf({ ...maker, category: "boxes" }, rows, shared);

export const BOXES: Sku[] = [
  ...boxes({ code: "RAC", brand: "RACO", leadDays: 3, listAt: 2.12 }, { material: "steel" }, [
    ["192", "square box", `BOX 4" SQ 1-1/2" DEEP 1/2" KO STEEL`, { size: "4" }, 1.66, [386, 412, 173],
      ["1900 box", "4 square box", "4sq box", "4 square shallow"], {
        subs: [["RAC-232", "upgrade", "Same 4 in square face, so covers and rings fit. It is 2-1/8 in deep, so check the wall."]],
      }],
    ["232", "square box", `BOX 4" SQ 2-1/8" DEEP 1/2"-3/4" KO STEEL`, { size: "4" }, 2.17, [524, 638, 241],
      ["deep 1900 box", "4 square deep box", "4sq deep", "4x4 deep box"]],
    ["187", "extension ring", `EXTENSION RING 4" SQ 1-1/2" DEEP STEEL`, { size: "4" }, 2.23, [94, 127, 41],
      ["1900 extension", "4 square extension ring", "4sq ext ring"]],
    ["257", "square box", `BOX 4-11/16" SQ 2-1/8" DEEP 1/2"-3/4" KO STEEL`, { size: "4-11/16" }, 4.24, [116, 143, 37],
      ["4-11/16 box", "five square box", "11b box"], {
        subs: [["RAC-260", "upgrade", "Same 4-11/16 in face with more room inside. It is 3-1/4 in deep, so check the wall."]],
      }],
    ["260", "square box", `BOX 4-11/16" SQ 3-1/4" DEEP 1/2"-2" KO WELDED STEEL`, { size: "4-11/16" }, 9.85, [18, 23, 0],
      ["4-11/16 deep box", "five square deep box"]],
    ["262", "extension ring", `EXTENSION RING 4-11/16" SQ 2-1/8" DEEP STEEL`, { size: "4-11/16" }, 5.38, [21, 16, 7],
      ["4-11/16 extension ring", "five square extension"]],
    ["752", "box cover", `COVER 4" SQ FLAT BLANK STEEL`, { size: "4" }, 0.64, [417, 503, 186],
      ["1900 blank", "4 square blank cover", "4sq blank"]],
    ["768", "mud ring", `MUD RING 4" SQ 1-DEVICE 5/8" RAISED STEEL`, { size: "4", gang: 1 }, 1.08, [342, 476, 158],
      ["1900 mud ring", "single gang mud ring", "one gang plaster ring", "4 square mud ring"]],
    ["778", "mud ring", `MUD RING 4" SQ 2-DEVICE 1/2" RAISED STEEL`, { size: "4", gang: 2 }, 1.43, [138, 189, 62],
      ["two gang mud ring", "double gang mud ring", "2 gang plaster ring"]],
    ["800C", "box cover", `COVER 4" SQ EXPOSED WORK 1 TOGGLE SWITCH 1/2" RAISED STEEL`, { size: "4", gang: 1 }, 1.46, [87, 76, 34],
      ["1900 switch cover", "4 square switch cover", "4sq toggle cover"]],
    ["902C", "box cover", `COVER 4" SQ EXPOSED WORK 1 DUPLEX RECEPTACLE 1/2" RAISED STEEL`, { size: "4", gang: 1 }, 1.52, [214, 167, 81],
      ["1900 duplex cover", "4 square receptacle cover", "industrial cover duplex", "4sq duplex cover"]],
    ["125", "octagon box", `BOX 4" OCTAGON 1-1/2" DEEP 1/2" KO STEEL`, { size: "4" }, 1.91, [103, 88, 49],
      ["4 octagon box", "octagon box shallow", "4 oct box"], {
        subs: [["RAC-167", "upgrade", "Same 4 in octagon face, 2-1/8 in deep instead of 1-1/2. Check the ceiling depth."]],
      }],
    ["167", "octagon box", `BOX 4" OCTAGON 2-1/8" DEEP 1/2"-3/4" KO STEEL`, { size: "4" }, 2.46, [79, 64, 28],
      ["deep octagon box", "4 octagon deep"]],
    ["722", "box cover", `COVER 4" OCTAGON FLAT BLANK STEEL`, { size: "4" }, 0.77, [146, 112, 58],
      ["octagon blank cover", "round blank cover 4"]],
    ["660", "handy box", `BOX HANDY 4X2 1-7/8" DEEP 1/2" KO STEEL`, { gang: 1 }, 1.84, [0, 0, 0],
      ["handy box", "utility box", "handy box 1-7/8"], {
        subs: [["RAC-670", "upgrade", "Same handy box face and covers, 2-1/8 in deep instead of 1-7/8."]],
      }],
    ["670", "handy box", `BOX HANDY 4X2 2-1/8" DEEP 1/2" KO WELDED STEEL`, { gang: 1 }, 2.39, [118, 57, 0],
      ["deep handy box", "handy box 2-1/8", "deep utility box"]],
    ["864", "box cover", "COVER HANDY BOX 1 DUPLEX RECEPTACLE STEEL", { gang: 1 }, 0.74, [153, 81, 66],
      ["handy box duplex cover", "handy receptacle cover"]],
    ["865", "box cover", "COVER HANDY BOX 1 TOGGLE SWITCH STEEL", { gang: 1 }, 0.74, [109, 68, 43],
      ["handy box switch cover", "handy toggle cover"]],
  ]),

  ...boxes({ code: "CAR", brand: "Carlon", leadDays: 4, listAt: 2.2 }, { material: "PVC" }, [
    ["B118A", "nail-on box", "BOX PVC 1G 18 CU IN NAIL-ON NEW WORK BLUE", { gang: 1, color: "blue" }, 0.79, [612, 354, 287],
      ["single gang nail on", "1 gang blue box", "18 cube nail on"], {
        subs: [["CAR-B120A", "upgrade", "Same one gang nail-on box with 20 cu in instead of 18."]],
      }],
    ["B120A", "nail-on box", "BOX PVC 1G 20 CU IN NAIL-ON NEW WORK BLUE", { gang: 1, color: "blue" }, 0.93, [437, 226, 194],
      ["20 cube nail on", "deep single gang nail on"]],
    ["B232A", "nail-on box", "BOX PVC 2G 32 CU IN NAIL-ON NEW WORK BLUE", { gang: 2, color: "blue" }, 2.06, [183, 97, 88],
      ["two gang nail on", "2 gang blue box", "double gang nail on"]],
    ["B114R", "old work box", "BOX PVC 1G 14 CU IN OLD WORK BLUE", { gang: 1, color: "blue" }, 1.94, [214, 132, 91],
      ["single gang old work", "1 gang cut in box", "remodel box", "1 gang remodel box"]],
    ["B225R", "old work box", "BOX PVC 2G 25 CU IN OLD WORK BLUE", { gang: 2, color: "blue" }, 3.62, [86, 41, 37],
      ["two gang old work", "2 gang cut in box", "2 gang remodel box"]],
    ["B618R", "ceiling box", `BOX PVC 4" ROUND 18 CU IN OLD WORK CEILING BLUE`, { size: "4", color: "blue" }, 3.18, [64, 29, 33],
      ["round old work box", "ceiling remodel box", "4 round cut in box"]],
    ["E989NNJ", "junction box", "JUNCTION BOX PVC 4X4X2 GRAY SCREW COVER", { dims: "4x4x2", color: "gray" }, 7.15, [32, 11, 24],
      ["4x4x2 pvc jbox", "4x4x2 plastic junction box"]],
    ["E987R", "junction box", "JUNCTION BOX NONMETALLIC 6X6X4 GRAY SCREW COVER", { dims: "6x6x4", color: "gray" }, 20.4, [17, 6, 13],
      ["6x6x4 pvc jbox", "6x6x4 plastic junction box"]],
  ]),

  ...boxes({ code: "HUB", brand: "Hubbell", leadDays: 4, listAt: 2.05 }, { color: "gray" }, [
    ["5320-0", "weatherproof box", `BOX WEATHERPROOF 1G (3) 1/2" HUBS GRAY DIE CAST`, { gang: 1, size: "1/2" }, 4.46, [124, 71, 68],
      ["bell box", "1/2 bell box", "single gang bell box", "1 gang wp box 1/2"]],
    ["5324-0", "weatherproof box", `BOX WEATHERPROOF 1G (3) 3/4" HUBS GRAY DIE CAST`, { gang: 1, size: "3/4" }, 5.12, [73, 38, 44],
      ["3/4 bell box", "1 gang wp box 3/4"]],
    ["5173-0", "weatherproof cover", "COVER WEATHERPROOF 1G BLANK GRAY", { gang: 1 }, 1.71, [96, 52, 47],
      ["bell box blank", "1 gang wp blank", "weatherproof blank"]],
  ]),
  ...boxes({ code: "TAY", brand: "TayMac", leadDays: 5, listAt: 1.98 }, {}, [
    ["MM420C", "in-use cover", `COVER WEATHERPROOF IN-USE 1G EXTRA DUTY 2-3/4" DEEP CLEAR`, { gang: 1, color: "clear" }, 8.65, [58, 33, 21],
      ["bubble cover", "in use cover", "while in use cover", "1 gang bubble cover"]],
  ]),
  ...boxes({ code: "HOF", brand: "nVent Hoffman", leadDays: 7, listAt: 1.94 }, { material: "steel", color: "gray" }, [
    ["ASE6X6X4", "pull box", "ENCLOSURE SCREW COVER N1 6X6X4 W/KO STEEL GRAY", { dims: "6x6x4" }, 13.2, [27, 14, 9],
      ["6x6x4 screw cover", "6x6x4 can", "6x6x4 pull box"], {
        subs: [["HOF-ASE8X8X4", "upgrade", "Same type 1 screw cover box, 2 in larger each way and just as deep. Check the wall space."]],
      }],
    ["ASE8X8X4", "pull box", "ENCLOSURE SCREW COVER N1 8X8X4 W/KO STEEL GRAY", { dims: "8x8x4" }, 17.6, [22, 17, 6],
      ["8x8x4 screw cover", "8x8x4 can", "8x8x4 pull box"], {
        subs: [["HOF-ASE12X12X4", "upgrade", "Same type 1 screw cover box, 4 in larger each way and just as deep. Check the wall space."]],
      }],
    ["ASE12X12X4", "pull box", "ENCLOSURE SCREW COVER N1 12X12X4 W/KO STEEL GRAY", { dims: "12x12x4" }, 29.3, [11, 8, 0],
      ["12x12x4 screw cover", "12x12x4 can", "12x12x4 pull box"], {
        subs: [["HOF-A12R126", "upgrade", "Same 12 x 12 face in a rainproof 3R box, 2 in deeper. Fine indoors."]],
      }],
    ["A12R126", "pull box", "ENCLOSURE SCREW COVER N3R 12X12X6 W/KO STEEL GRAY", { dims: "12x12x6" }, 58.4, [3, 0, 2],
      ["12x12x6 3r can", "12x12x6 rainproof box", "12x12x6 outdoor jbox"]],
  ]),
];
