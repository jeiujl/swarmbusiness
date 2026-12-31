import type { Sku } from "@/lib/types";
import { shelf } from "./build";

const LITHONIA = { category: "lighting", code: "LIT", brand: "Lithonia", leadDays: 8, listAt: 1.74 } as const;
const KEYSTONE = { category: "lighting", code: "KEY", brand: "Keystone", leadDays: 6, listAt: 1.9 } as const;
const PHILIPS = { category: "lighting", code: "PHL", brand: "Philips", leadDays: 6, listAt: 1.86 } as const;
const SYLVANIA = { category: "lighting", code: "SYL", brand: "Sylvania", leadDays: 7, listAt: 1.95 } as const;
/** Screw-in lamps are bought by shape and watts, so they carry our own numbers. */
const SATCO = { category: "lighting", code: "SAT", brand: "Satco", leadDays: 5, listAt: 2.1 } as const;

const MVOLT = { volts: "120/277" } as const;
const CASE_OF_30 = { qty: 30, unit: "EA", label: "case of 30" } as const;

export const LIGHTING: Sku[] = [
  ...shelf(LITHONIA, [
    ["LQM S W 3 R 120/277 EL N M6", "exit sign", "EXIT SIGN LED RED LETTERS WHITE HSG 120/277V W/BATTERY",
      { ...MVOLT, color: "red" }, 27.4, [31, 26, 12],
      ["red exit sign", "exit sign battery backup", "led exit light red"], {
        subs: [["LIT-EXRG-EL-M6", "equivalent", "Also a white battery exit sign for 120/277 V. A switch inside picks red or green letters."]],
      }],
    ["EXRG EL M6", "exit sign", "EXIT SIGN LED RED/GREEN SELECT WHITE HSG 120/277V W/BATTERY", MVOLT, 21.8, [44, 38, 17],
      ["red green exit sign", "exit sign selectable color", "contractor grade exit sign"]],
    ["ECRG RD M6", "exit combo", "EXIT COMBO LED RED/GREEN SELECT 2 ROUND HEADS 120/277V W/BATTERY", MVOLT, 34.6, [37, 29, 0],
      ["exit combo", "exit light with heads", "exit emergency combo"]],
    ["ELM2L UVOLT LTP M12", "emergency light", "EMERGENCY LIGHT LED 2 HEAD WHITE 120-347V W/BATTERY", { color: "white" }, 38.9, [26, 19, 8],
      ["bug eye light", "2 head emergency light", "emergency light battery"]],
    ["ERE W SGL RD M24", "remote head", "REMOTE HEAD LED SINGLE ROUND WHITE INDOOR DAMP LOC", { color: "white" }, 14.2, [9, 6, 0],
      ["emergency remote head", "single remote head"]],
    ["TWX1 LED P2 40K MVOLT PE DDBTXD", "wall pack", "WALL PACK LED 2950LM 4000K 120-277V W/PHOTOCELL BRONZE",
      { ...MVOLT, color: "bronze" }, 91.5, [13, 9, 6], ["small led wall pack", "wall pack with photocell"]],
    ["TWX1 LED ALO 40K MVOLT DDBTXD", "wall pack", "WALL PACK LED ADJ LUMEN SIZE 1 4000K 120-277V BRONZE",
      { ...MVOLT, color: "bronze" }, 102, [8, 7, 0], ["adjustable lumen wall pack", "led wall pack size 1"]],
    ["TWX2 LED ALO 40K MVOLT DDBTXD", "wall pack", "WALL PACK LED ADJ LUMEN SIZE 2 4000K 120-277V BRONZE",
      { ...MVOLT, color: "bronze" }, 137, [6, 5, 2], ["medium led wall pack", "led wall pack size 2"]],
    ["CPX 2X4 4000LM 40K M2", "flat panel", "FLAT PANEL LED 2X4 4000LM 4000K 120-277V", { ...MVOLT, dims: "2x4" }, 49.8, [0, 0, 0],
      ["2x4 panel 4000k", "2x4 led panel 4000 lumen"], {
        leadDays: 21,
        subs: [["LIT-CPANL-2X4-ALO6-SWW7-M2", "upgrade",
          "Same 2x4 lay-in panel and voltage. Lumens and color are set by a switch on the back, 4000 lm and 4000K included."]],
      }],
    ["CPANL 2X4 ALO6 SWW7 M2", "flat panel", "FLAT PANEL LED 2X4 4000/5000/6000LM 3500/4000/5000K 120-277V",
      { ...MVOLT, dims: "2x4" }, 57.2, [68, 82, 19], ["2x4 led panel", "2x4 flat panel selectable", "2x4 lay in"]],
    ["CPANL 2X2 ALO1 SWW7 M4", "flat panel", "FLAT PANEL LED 2X2 2400/3300/4400LM 3500/4000/5000K 120-277V",
      { ...MVOLT, dims: "2x2" }, 43.6, [54, 71, 23], ["2x2 led panel", "2x2 flat panel selectable", "2x2 lay in"]],
    ["IBE 15LM MVOLT 40K", "high bay", "HIGH BAY LED LINEAR 15000LM 105W 4000K 120-277V", MVOLT, 146, [0, 0, 0],
      ["linear high bay 15000", "led high bay 15k lumen"], {
        subs: [["LIT-IBE-18LM-MVOLT-40K", "upgrade", "Same fixture family, mounting and color with 18,000 lumens instead of 15,000."]],
      }],
    ["IBE 18LM MVOLT 40K", "high bay", "HIGH BAY LED LINEAR 18000LM 4000K 120-277V", MVOLT, 163, [12, 14, 4],
      ["linear high bay 18000", "led high bay 18k lumen"], {
        subs: [["LIT-CPHB-18LM-MVOLT-40K", "equivalent", "Same 18,000 lumens, 4000K and voltage in a shorter housing. Check the hanging points."]],
      }],
    ["CPHB 18LM MVOLT 40K", "high bay", "HIGH BAY LED COMPACT 18000LM 133W 4000K 120-277V", MVOLT, 121, [16, 9, 5],
      ["compact high bay 18000"], {
        subs: [["LIT-IBE-18LM-MVOLT-40K", "equivalent", "Same 18,000 lumens, 4000K and voltage in a longer housing. Check the hanging hardware."]],
      }],
    ["CPRB ALO13 UVOLT SWW9 80CRI DBL", "high bay", "HIGH BAY LED ROUND UFO 12000/15000/18000LM 4000/5000K 120-347V BLACK",
      { color: "black" }, 108, [21, 17, 9], ["ufo high bay", "round high bay", "led ufo light"]],
    ["CSVT L48 ALO3 MVOLT SWW3 80CRI", "vapor tight", "VAPOR TIGHT LED 4FT 3000/4000/5000LM 3500/4000/5000K 120-277V",
      { ...MVOLT, lengthFt: 4 }, 71.4, [14, 18, 8], ["4 foot vapor tight", "led vapor tight", "wash bay light 4ft"]],
    ["CSS L48 ALO3 MVOLT SWW3 80CRI", "strip light", "STRIP LIGHT LED 4FT 3000/4000/5000LM 3500/4000/5000K 120-277V",
      { ...MVOLT, lengthFt: 4 }, 42.3, [33, 27, 14], ["4 foot led strip", "4ft shop light", "strip fixture 4ft"]],
  ]),
  ...shelf(KEYSTONE, [
    ["KT-LED15T8-48GC-840-DX2 /G2", "led tube", "LAMP LED T8 TUBE 48IN 15W 4000K TYPE B BALLAST BYPASS 120-277V",
      { ...MVOLT, lengthFt: 4 }, 6.35, [286, 341, 118], ["4 foot led tube 4000k", "led t8 bypass 4000k", "type b led tube 4000k"]],
    ["KT-LED15T8-48GC-850-D /G3", "led tube", "LAMP LED T8 TUBE 48IN 15W 5000K TYPE B BALLAST BYPASS 120-277V",
      { ...MVOLT, lengthFt: 4 }, 6.35, [174, 96, 87], ["4 foot led tube 5000k", "led t8 bypass 5000k", "daylight led tube"]],
  ]),
  ...shelf(PHILIPS, [
    ["ICN-2P32-N", "ballast", "BALLAST ELECTRONIC T8 1-2 LAMP F32T8 INSTANT START 120-277V", MVOLT, 15.7, [38, 24, 19],
      ["2 lamp t8 ballast", "t8 ballast 2 lamp electronic"], {
        replaces: [["Sylvania", "QHE2X32T8/UNV ISN-SC"], ["GE", "GE232MAX-N/ULTRA"], ["Keystone", "KTEB-232-UV-IS-N-P"]],
      }],
    ["ICN-4P32-N", "ballast", "BALLAST ELECTRONIC T8 3-4 LAMP F32T8 INSTANT START 120-277V", MVOLT, 20.9, [27, 31, 11],
      ["4 lamp t8 ballast", "t8 ballast 4 lamp electronic"], {
        replaces: [["Sylvania", "QHE4X32T8/UNV ISN-SC"], ["GE", "GE432MAX-N/ULTRA"], ["Keystone", "KTEB-432-UV-IS-N-P"]],
      }],
    ["71A6071-001D", "hid ballast", "BALLAST KIT HID 400W METAL HALIDE M59 QUAD TAP 120/208/240/277V", {}, 94.5, [0, 0, 0],
      ["400 watt metal halide ballast", "400w mh ballast kit"], {
        subs: [["PHL-71A6051-001D", "upgrade", "Same 400 W M59 kit with a 480 V tap added to the other four."]],
      }],
    ["71A6051-001D", "hid ballast", "BALLAST KIT HID 400W METAL HALIDE M59 5 TAP 120/208/240/277/480V", {}, 104, [2, 2, 1],
      ["400 watt metal halide ballast 480v", "400w mh ballast 5 tap"]],
  ]),
  ...shelf(SYLVANIA, [
    ["LU150/55/ECO", "hid lamp", "LAMP HID HIGH PRESSURE SODIUM 150W S55 MOGUL CLEAR", { color: "clear" }, 13.8, [17, 11, 14],
      ["150 watt hps bulb", "150w high pressure sodium lamp"], { replaces: [["Philips", "C150S55"], ["GE", "LU150/55"]] }],
    ["LU400/ECO", "hid lamp", "LAMP HID HIGH PRESSURE SODIUM 400W S51 MOGUL CLEAR", { color: "clear" }, 16.2, [12, 8, 9],
      ["400 watt hps bulb", "400w high pressure sodium lamp"], { replaces: [["Philips", "C400S51"], ["GE", "LU400"]] }],
    ["M175/U", "hid lamp", "LAMP HID METAL HALIDE 175W M57 MOGUL CLEAR", { color: "clear" }, 18.6, [11, 6, 7],
      ["175 watt metal halide bulb", "175w mh lamp"], { replaces: [["Philips", "MH175/U"], ["GE", "MVR175/U"]] }],
    ["M400/U", "hid lamp", "LAMP HID METAL HALIDE 400W M59 MOGUL CLEAR", { color: "clear" }, 20.4, [23, 19, 8],
      ["400 watt metal halide bulb", "400w mh lamp"], { replaces: [["Philips", "MH400/U"], ["GE", "MVR400/U"]] }],
    ["FO32/841/ECO", "fluorescent lamp", "LAMP FLUORESCENT T8 32W 48IN 4100K CS/30", { lengthFt: 4 }, 117, [9, 12, 5],
      ["case of t8 bulbs", "4 foot t8 bulbs", "f32t8 lamps", "f32t8/841"], {
        uom: "CS", pack: CASE_OF_30,
        replaces: [["Philips", "F32T8/TL841/ALTO"], ["GE", "F32T8/SPX41/ECO"]],
      }],
  ]),
  ...shelf(SATCO, [
    ["S11412", "led lamp", "LAMP LED A19 9W 60W EQUAL 2700K E26 MEDIUM 120V NON-DIM", { volts: "120" }, 1.42, [264, 187, 143],
      ["60 watt led bulb", "a19 led bulb", "regular led light bulb"]],
    ["S9620", "led lamp", "LAMP LED BR30 9.5W 65W EQUAL 2700K E26 MEDIUM 120V DIMMABLE", { volts: "120" }, 2.65, [118, 94, 57],
      ["br30 led bulb", "led flood bulb br30", "recessed can bulb"]],
  ]),
];
