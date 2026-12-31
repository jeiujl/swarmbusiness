import type { Sku } from "@/lib/types";
import { shelf, type Family } from "./build";

const supply = (code: string, brand: string, leadDays = 4, listAt = 2.08): Omit<Family, "kind"> => ({
  category: "mro", code, brand, leadDays, listAt,
});

/** Aerosols, solvents and cement ship ground only. */
const GROUND = { compliance: "hazmat-ground" } as const;
const boxOf = (qty: number) => ({ uom: "BX", pack: { qty, unit: "EA", label: `box of ${qty}` } }) as const;
const bagOf = (qty: number) => ({ uom: "BG", pack: { qty, unit: "EA", label: `bag of ${qty}` } }) as const;

export const MRO: Sku[] = [
  ...shelf(supply("MMM", "3M", 3), [
    ["33+SUPER-3/4X66FT", "electrical tape", `TAPE VINYL ELECTRICAL SUPER 33+ 3/4" X 66FT BLACK`, { size: "3/4", color: "black" }, 4.85,
      [318, 247, 196], ["super 33", "33 tape", "scotch 33", "black tape"]],
  ]),
  ...shelf(supply("NSH", "Nashua"), [
    ["324A-2.5X60", "foil tape", `TAPE FOIL HVAC UL181 2-1/2" X 60YD`, { size: "2-1/2" }, 16.9, [42, 31, 19],
      ["foil tape", "hvac foil tape 2-1/2", "ul181 tape"]],
  ]),
  ...shelf(supply("IDL", "Ideal", 3), [
    ["31-358", "wire lubricant", "LUBRICANT WIRE PULLING YELLOW 77 1QT", {}, 11.6, [47, 38, 21],
      ["yellow 77", "wire lube quart", "pulling soap"], {
        subs: [["IDL-31-388", "equivalent", "Also safe on THHN and NM jackets. Clear gel, so it does not mark the wire or your hands."]],
      }],
    ["31-388", "wire lubricant", "LUBRICANT WIRE PULLING CLEARGLIDE 1QT", {}, 13.7, [0, 0, 0], ["clearglide", "clear wire lube"], {
      subs: [["IDL-31-358", "equivalent", "Also safe on THHN and NM jackets. Yellow wax base, so it leaves some residue."]],
    }],
  ]),
  ...shelf(supply("CRC", "CRC"), [
    ["05103", "contact cleaner", "CLEANER ELECTRONIC QD 11OZ AEROSOL", {}, 9.35, [54, 36, 41],
      ["contact cleaner", "electrical contact cleaner", "qd cleaner"], GROUND],
    ["05089", "parts cleaner", "CLEANER BRAKE AND PARTS BRAKLEEN 19OZ AEROSOL NON-FLAMMABLE", {}, 7.9, [31, 17, 39],
      ["brake clean", "brake cleaner", "brakleen", "parts cleaner spray"], GROUND],
  ]),
  ...shelf(supply("WDF", "WD-40"), [
    ["490057", "penetrating lubricant", "LUBRICANT PENETRATING WD-40 12OZ AEROSOL SMART STRAW", {}, 7.45, [63, 41, 57],
      ["wd40", "wd 40 can"], GROUND],
  ]),
  ...shelf(supply("NUC", "Nu-Calgon", 5), [
    ["4171-75", "coil cleaner", "CLEANER COIL EVAP FOAM NO RINSE 18OZ AEROSOL", {}, 11.3, [38, 24, 17],
      ["evap foam", "no rinse coil cleaner", "evaporator coil cleaner can"], GROUND],
    ["4291-08", "coil cleaner", "CLEANER COIL CONDENSER NU-BRITE 1GAL", {}, 24.8, [21, 16, 9],
      ["nu brite", "condenser coil cleaner gallon"], GROUND],
    ["4182-24", "leak detector", "LEAK DETECTOR BUBBLE CAL-BLUE PLUS 1QT", {}, 12.6, [26, 18, 12],
      ["cal blue", "leak detector spray", "gas leak bubbles"]],
  ]),
  ...shelf(supply("REC", "RectorSeal"), [
    ["25431", "pipe sealant", "SEALANT PIPE THREAD NO 5 1PT", {}, 9.7, [44, 23, 36],
      ["rectorseal", "rectorseal 5", "number 5 pipe dope", "yellow pipe dope"], GROUND],
  ]),
  ...shelf(supply("OAT", "Oatey"), [
    ["31013", "pvc cement", "CEMENT PVC CLEAR REGULAR BODY 8OZ LOW VOC", {}, 5.15, [57, 29, 33],
      ["pvc glue", "clear pvc cement", "pvc cement 8 oz"], GROUND],
  ]),
  ...shelf(supply("LOC", "Loctite", 5), [
    ["24221", "threadlocker", "THREADLOCKER 242 BLUE MEDIUM STRENGTH 10ML", { color: "blue" }, 13.9, [18, 9, 22],
      ["blue loctite", "loctite 242"]],
  ]),
  ...shelf(supply("HAR", "Harris", 5, 1.96), [
    ["15620F1", "brazing rod", `BRAZING ROD STAY-SILV 15 1/8" X 20" 1LB TUBE 28 STICKS`, { weightLb: 1 }, 176, [14, 9, 5],
      ["15 percent silver solder", "stay silv 15", "silfos 15", "brazing rods 15%"]],
  ]),
  ...shelf(supply("MIL", "Milwaukee", 4, 1.94), [
    ["48-00-5184", "saw blade", `SAWZALL BLADE METAL 6" 18TPI 5PK`, { size: "6" }, 14.3, [52, 44, 28],
      ["sawzall blades 18 tpi", "metal sawzall blades 6 inch"], { uom: "PK", pack: { qty: 5, unit: "EA", label: "pack of 5" } }],
    ["48-89-9204", "step bit", `STEP BIT #4 3/16" TO 7/8" 12 HOLE SIZES`, { size: "7/8" }, 31.6, [13, 8, 5],
      ["unibit 7/8", "step bit 7/8", "number 4 step bit"]],
  ]),
  ...shelf(supply("KLE", "Klein", 4, 1.92), [
    ["11055", "wire stripper", "WIRE STRIPPER AND CUTTER 10-18AWG SOLID 12-20AWG STRANDED", {}, 17.6, [24, 19, 11],
      ["klein strippers", "wire strippers"]],
    ["D213-9NE", "pliers", `PLIERS SIDE CUTTING LINEMANS 9"`, { size: "9" }, 33.2, [17, 13, 6],
      ["linemans pliers", "klein linemans", "kleins", "9 inch side cutters"]],
    ["NCVT1P", "voltage tester", "TESTER VOLTAGE NON-CONTACT PEN 50-1000VAC", {}, 13.8, [29, 26, 14],
      ["tick tracer", "klein tick tracer", "voltage pen", "non contact tester"]],
  ]),
  ...shelf(supply("FLU", "Fluke", 9, 1.86), [
    ["FLUKE-116", "multimeter", "MULTIMETER HVAC TRUE RMS W/TEMPERATURE AND MICROAMPS", {}, 214, [3, 2, 0],
      ["fluke 116", "hvac multimeter"]],
  ]),
  ...shelf(supply("ENR", "Energizer"), [
    ["EN91", "battery", "BATTERY AA ALKALINE INDUSTRIAL BX/24", {}, 11.9, [48, 37, 42], ["aa batteries", "box of double a batteries"], boxOf(24)],
    ["EN22", "battery", "BATTERY 9V ALKALINE INDUSTRIAL BX/12", {}, 17.8, [36, 29, 31], ["9v batteries", "9 volt batteries for smokes"], boxOf(12)],
  ]),
  ...shelf(supply("SAS", "SAS Safety"), [
    ["66518", "gloves", "GLOVES NITRILE DISPOSABLE RAVEN BLACK LARGE POWDER FREE BX/100", { color: "black" }, 8.6, [71, 48, 63],
      ["nitrile gloves large", "black nitrile gloves"], boxOf(100)],
  ]),
  ...shelf(supply("RAD", "Radians"), [
    ["MR0110ID", "safety glasses", "GLASSES SAFETY MIRAGE CLEAR LENS CLEAR FRAME", { color: "clear" }, 1.85, [146, 118, 92],
      ["clear safety glasses", "safety glasses"]],
  ]),
  ...shelf(supply("DOT", "L.H. Dottie", 3), [
    ["CT-8-50-BLK", "cable tie", `CABLE TIE 8" 50LB UV BLACK BG/100`, { size: "8", color: "black" }, 3.1, [132, 97, 74],
      ["8 inch zip ties black", "8 inch wire ties"], {
        ...bagOf(100),
        subs: [["DOT-CT-11-50-BLK", "upgrade", "Same 50 lb UV black tie, 3 in longer. Trim the tail."]],
      }],
    ["CT-11-50-BLK", "cable tie", `CABLE TIE 11" 50LB UV BLACK BG/100`, { size: "11", color: "black" }, 4.85, [118, 83, 61],
      ["11 inch zip ties black", "11 inch wire ties"], bagOf(100)],
  ]),
];
