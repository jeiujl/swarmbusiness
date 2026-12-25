import type { Sku } from "@/lib/types";
import { shelf } from "./build";

const SQUARE_D = { category: "disconnects", code: "SQD", brand: "Square D", leadDays: 7, listAt: 1.76 } as const;
const EATON = { category: "disconnects", code: "ETN", brand: "Eaton", leadDays: 5, listAt: 1.95 } as const;

const V240 = { poles: 2, volts: "240" } as const;
const V600 = { poles: 3, phase: 3, volts: "600" } as const;
const PANEL = { phase: 1, volts: "120/240" } as const;

const OUTDOOR = "Same switch and fuse clips in a rainproof 3R enclosure, which is fine indoors.";
const OUTDOOR_NF = "Same non-fused switch in a rainproof 3R enclosure, which is fine indoors.";

export const DISCONNECTS: Sku[] = [
  ...shelf(SQUARE_D, [
    ["D221N", "fusible disconnect", "SAFETY SWITCH GD FUSIBLE 2P 30A 240V N1 W/NEUTRAL", { ...V240, amps: 30 }, 54.6, [12, 9, 5],
      ["30a 240v fused disconnect indoor", "30 amp fused safety switch 240"], {
        subs: [["SQD-D221NRB", "upgrade", OUTDOOR]],
        replaces: [["Eaton", "DG221NGB"], ["GE", "TG3221"], ["Siemens", "GF221N"]],
      }],
    ["D221NRB", "fusible disconnect", "SAFETY SWITCH GD FUSIBLE 2P 30A 240V 3R W/NEUTRAL", { ...V240, amps: 30 }, 86.2, [14, 7, 8],
      ["30a 240v fused disconnect outdoor", "30 amp fused safety switch 3r"], {
        replaces: [["Eaton", "DG221NRB"], ["GE", "TG3221R"], ["Siemens", "GF221NR"]],
      }],
    ["D222N", "fusible disconnect", "SAFETY SWITCH GD FUSIBLE 2P 60A 240V N1 W/NEUTRAL", { ...V240, amps: 60 }, 91.8, [8, 6, 3],
      ["60a 240v fused disconnect indoor", "60 amp fused safety switch 240"], {
        subs: [["SQD-D222NRB", "upgrade", OUTDOOR]],
        replaces: [["Eaton", "DG222NGB"], ["GE", "TG3222"], ["Siemens", "GF222N"]],
      }],
    ["D222NRB", "fusible disconnect", "SAFETY SWITCH GD FUSIBLE 2P 60A 240V 3R W/NEUTRAL", { ...V240, amps: 60 }, 143, [7, 5, 4],
      ["60a 240v fused disconnect outdoor", "60 amp fused safety switch 3r"], {
        replaces: [["Eaton", "DG222NRB"], ["GE", "TG3222R"], ["Siemens", "GF222NR"]],
      }],
    ["DU221RB", "non-fusible disconnect", "SAFETY SWITCH GD NON-FUSED 2P 30A 240V 3R", { ...V240, amps: 30 }, 63.4, [9, 4, 6],
      ["30a 240v non fused disconnect outdoor", "30 amp unfused switch 3r"], {
        subs: [["SQD-DU222RB", "upgrade", "Same non-fused 3R switch rated 60 A instead of 30. The enclosure is the same type."]],
        replaces: [["Eaton", "DG221URB"]],
      }],
    ["DU222RB", "non-fusible disconnect", "SAFETY SWITCH GD NON-FUSED 2P 60A 240V 3R", { ...V240, amps: 60 }, 98.5, [6, 5, 3],
      ["60a 240v non fused disconnect outdoor", "60 amp unfused switch 3r"], { replaces: [["Eaton", "DG222URB"]] }],
    ["H361", "fusible disconnect", "SAFETY SWITCH HD FUSIBLE 3P 30A 600V N1", { ...V600, amps: 30 }, 221, [4, 5, 1],
      ["30a 600v 3 pole fused disconnect indoor", "30 amp heavy duty fused switch"], {
        subs: [["SQD-H361RB", "upgrade", OUTDOOR]],
        replaces: [["Eaton", "DH361FGK"], ["Siemens", "HF361"]],
      }],
    ["H361RB", "fusible disconnect", "SAFETY SWITCH HD FUSIBLE 3P 30A 600V 3R", { ...V600, amps: 30 }, 356, [2, 3, 1],
      ["30a 600v 3 pole fused disconnect outdoor"], { replaces: [["Eaton", "DH361FRK"], ["Siemens", "HF361R"]] }],
    ["H362", "fusible disconnect", "SAFETY SWITCH HD FUSIBLE 3P 60A 600V N1", { ...V600, amps: 60 }, 268, [0, 0, 0],
      ["60a 600v 3 pole fused disconnect indoor", "60 amp heavy duty fused switch"], {
        replaces: [["Eaton", "DH362FGK"], ["Siemens", "HF362"]],
      }],
    ["HU361", "non-fusible disconnect", "SAFETY SWITCH HD NON-FUSED 3P 30A 600V N1", { ...V600, amps: 30 }, 156, [6, 7, 2],
      ["30a 600v 3 pole non fused disconnect indoor", "30 amp heavy duty unfused switch"], {
        subs: [
          ["SQD-HU361RB", "upgrade", OUTDOOR_NF],
          ["SQD-HU362", "upgrade", "Same non-fused switch rated 60 A instead of 30. The box is larger."],
        ],
        replaces: [["Eaton", "DH361UGK"], ["Siemens", "HNF361"]],
      }],
    ["HU361RB", "non-fusible disconnect", "SAFETY SWITCH HD NON-FUSED 3P 30A 600V 3R", { ...V600, amps: 30 }, 254, [4, 4, 1],
      ["30a 600v 3 pole non fused disconnect outdoor"], { replaces: [["Eaton", "DH361URK"], ["Siemens", "HNF361R"]] }],
    ["HU362", "non-fusible disconnect", "SAFETY SWITCH HD NON-FUSED 3P 60A 600V N1", { ...V600, amps: 60 }, 274, [3, 2, 1],
      ["60a 600v 3 pole non fused disconnect indoor", "60 amp heavy duty unfused switch"], {
        subs: [["SQD-HU363", "upgrade", "Same non-fused switch rated 100 A instead of 60. The box and the lugs are larger."]],
        replaces: [["Eaton", "DH362UGK"], ["Siemens", "HNF362"]],
      }],
    ["HU363", "non-fusible disconnect", "SAFETY SWITCH HD NON-FUSED 3P 100A 600V N1", { ...V600, amps: 100 }, 438, [1, 2, 0],
      ["100a 600v 3 pole non fused disconnect indoor", "100 amp heavy duty unfused switch"], {
        leadDays: 12, replaces: [["Eaton", "DH363UGK"], ["Siemens", "HNF363"]],
      }],
    ["QO200TR", "non-fusible ac disconnect", "DISCONNECT AC NON-FUSED 2P 60A 240V 3R MOLDED CASE SWITCH", { ...V240, amps: 60 }, 24.9, [0, 0, 0],
      ["60 amp ac disconnect switch type"], {
        subs: [["ETN-DPU222R", "equivalent", "Same 60 A, 240 V, non-fused, outdoor. It pulls out instead of switching."]],
      }],
    ["HOM3060M200PC", "load center", "LOAD CENTER HOM 200A MAIN BREAKER 30SP/60CIR INDOOR W/COVER PLUG-ON NEUTRAL",
      { ...PANEL, amps: 200, family: "HOM" }, 151, [6, 3, 4],
      ["200 amp homeline panel", "homeline 200a main breaker 30 space", "hom 200 amp panel"]],
    ["QO142M200PC", "load center", "LOAD CENTER QO 200A MAIN BREAKER 42SP/52CIR INDOOR W/COVER PLUG-ON NEUTRAL",
      { ...PANEL, amps: 200, family: "QO" }, 236, [4, 5, 1], ["200 amp qo panel", "qo 200a main breaker 42 space"]],
    ["HOM612L100RB", "load center", "LOAD CENTER HOM 100A MAIN LUG 6SP/12CIR 3R OUTDOOR",
      { ...PANEL, amps: 100, family: "HOM" }, 66.5, [8, 3, 9], ["homeline outdoor sub panel 100a", "6 space homeline 3r"]],
  ]),
  ...shelf(EATON, [
    ["DPF221R", "fusible ac disconnect", "DISCONNECT AC PULLOUT FUSIBLE 2P 30A 240V 3R", { ...V240, amps: 30 }, 14.8, [38, 22, 17],
      ["30 amp fused ac disconnect", "30a fused pullout", "30 amp fused pull out"], {
        replaces: [["GE", "TF30R"], ["Siemens", "WF2030"]],
      }],
    ["DPF222R", "fusible ac disconnect", "DISCONNECT AC PULLOUT FUSIBLE 2P 60A 240V 3R", { ...V240, amps: 60 }, 17.6, [46, 27, 21],
      ["60 amp fused ac disconnect", "60a fused pullout", "60 amp fused pull out"], {
        replaces: [["GE", "TF60R"], ["Siemens", "WF2060"]],
      }],
    ["DPU222R", "non-fusible ac disconnect", "DISCONNECT AC PULLOUT NON-FUSED 2P 60A 240V 3R", { ...V240, amps: 60 }, 11.9, [87, 53, 39],
      ["60 amp non fused ac disconnect", "60a non fused pullout", "ac disconnect 60 amp", "ac pullout"], {
        subs: [["SQD-QO200TR", "equivalent", "Same 60 A, 240 V, non-fused, outdoor. It has a switch instead of a pullout."]],
        replaces: [["GE", "TFN60R"]],
      }],
  ]),
];
