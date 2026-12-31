import type { Sku } from "@/lib/types";
import { shelf } from "./build";

const HONEYWELL = { category: "thermostats", code: "HON", brand: "Honeywell", leadDays: 4, listAt: 1.86 } as const;
const WHITE_RODGERS = { category: "thermostats", code: "WRO", brand: "White-Rodgers", leadDays: 5, listAt: 1.9 } as const;
const JOHNSON = { category: "thermostats", code: "JCI", brand: "Johnson Controls", leadDays: 7, listAt: 1.84 } as const;
const RANCO = { category: "thermostats", code: "RAN", brand: "Ranco", leadDays: 6, listAt: 1.84 } as const;

const LOW = { volts: "24" } as const;

export const THERMOSTATS: Sku[] = [
  ...shelf(HONEYWELL, [
    ["TH1110D2009", "thermostat", "THERMOSTAT T1 PRO NON-PROGRAMMABLE 1H/1C 24V", LOW, 21.6, [47, 29, 33],
      ["t1 pro", "basic digital thermostat", "non programmable stat 1h1c"], {
        subs: [["HON-TH3110D1008", "equivalent", "Same 1 heat, 1 cool, non-programmable. Different wallplate, so plan on moving the wires."]],
      }],
    ["TH3110D1008", "thermostat", "THERMOSTAT PRO 3000 NON-PROGRAMMABLE 1H/1C 24V", LOW, 29.8, [12, 8, 4],
      ["pro 3000 stat"], {
        subs: [["HON-TH1110D2009", "equivalent", "Same 1 heat, 1 cool, non-programmable. Different wallplate, so plan on moving the wires."]],
      }],
    ["TH4110U2005", "thermostat", "THERMOSTAT T4 PRO PROGRAMMABLE 1H/1C 24V", LOW, 36.9, [58, 37, 41],
      ["t4 pro", "t4 thermostat", "programmable stat 1h1c"], {
        subs: [["HON-TH6210U2001", "upgrade", "Same Pro wallplate and wiring with a larger screen. It also runs a heat pump with one stage of backup heat."]],
      }],
    ["TH4210U2002", "thermostat", "THERMOSTAT T4 PRO PROGRAMMABLE HEAT PUMP 2H/1C 24V", LOW, 43.5, [16, 11, 9],
      ["t4 pro heat pump", "t4 heat pump thermostat"], {
        subs: [["HON-TH6320U2008", "upgrade", "Same Pro wallplate, covers 2 heat, 1 cool heat pumps and up to 3 heat, 2 cool."]],
      }],
    ["TH5110D1006", "thermostat", "THERMOSTAT FOCUSPRO 5000 NON-PROGRAMMABLE 1H/1C 24V", LOW, 44.7, [0, 0, 0],
      ["focuspro 5000", "focus pro non programmable"], {
        subs: [
          ["HON-TH1110D2009", "equivalent", "Same 1 heat, 1 cool, non-programmable. Smaller screen and a different wallplate."],
          ["HON-TH3110D1008", "equivalent", "Same 1 heat, 1 cool, non-programmable. A plainer screen and a different wallplate."],
        ],
      }],
    ["TH6210U2001", "thermostat", "THERMOSTAT T6 PRO PROGRAMMABLE 2H/1C HEAT PUMP 1H/1C CONVENTIONAL 24V", LOW, 58.4, [34, 22, 18],
      ["t6 pro 2h1c", "t6 pro 1 stage cool"], {
        subs: [["HON-TH6220U2000", "upgrade", "Same T6 Pro and wallplate with a second cooling stage."]],
      }],
    ["TH6220U2000", "thermostat", "THERMOSTAT T6 PRO PROGRAMMABLE 2H/2C 24V", LOW, 64.8, [27, 19, 12],
      ["t6 pro 2h2c", "t6 pro 2 stage"], {
        subs: [["HON-TH6320U2008", "upgrade", "Same T6 Pro and wallplate, covers up to 3 heat, 2 cool."]],
      }],
    ["TH6320U2008", "thermostat", "THERMOSTAT T6 PRO PROGRAMMABLE HEAT PUMP 3H/2C 24V", LOW, 71.2, [29, 17, 14],
      ["t6 pro", "t6 pro 3h2c", "t6 pro heat pump"], {
        subs: [["HON-TH6320WF2003", "upgrade", "Same 3 heat, 2 cool with Wi-Fi added. It needs a common wire."]],
      }],
    ["TH6320WF2003", "thermostat", "THERMOSTAT T6 PRO WI-FI PROGRAMMABLE HEAT PUMP 3H/2C 24V", LOW, 94.6, [22, 16, 9],
      ["t6 wifi", "t6 pro wifi", "wifi thermostat t6"], {
        subs: [["HON-TH8321WF1001", "upgrade", "Same 3 heat, 2 cool and Wi-Fi with a color touchscreen. It needs a common wire too."]],
      }],
    ["TH8321WF1001", "thermostat", "THERMOSTAT VISIONPRO 8000 WI-FI TOUCHSCREEN 3H/2C 24V", LOW, 168, [6, 5, 0],
      ["visionpro wifi", "vision pro 8000", "touchscreen wifi stat"]],
    ["T87K1007", "thermostat", "THERMOSTAT THE ROUND MECHANICAL HEAT ONLY 24V", LOW, 33.9, [8, 4, 11],
      ["round thermostat", "honeywell round", "t87"]],
    ["TG511A1000", "thermostat guard", "GUARD THERMOSTAT MEDIUM CLEAR LOCKING W/KEYS", { color: "clear" }, 27.2, [18, 23, 5],
      ["thermostat guard", "locking stat cover", "thermostat lock box"]],
  ]),
  ...shelf(WHITE_RODGERS, [
    ["1F83C-11NP", "thermostat", "THERMOSTAT 80 SERIES NON-PROGRAMMABLE 1H/1C 24V", LOW, 27.9, [9, 6, 3],
      ["80 series stat 1h1c", "white rodgers non programmable"], {
        subs: [["HON-TH1110D2009", "equivalent", "Same 1 heat, 1 cool, non-programmable. Different maker and wallplate."]],
      }],
    ["1F85U-42PR", "thermostat", "THERMOSTAT 80 SERIES PROGRAMMABLE UNIVERSAL 4H/2C 24V", LOW, 61.4, [7, 5, 0],
      ["80 series universal stat", "white rodgers programmable"], {
        subs: [["WRO-1F87U-42WF", "upgrade", "Same maker and same 4 heat, 2 cool with Wi-Fi added. Check for a common wire."]],
      }],
    ["1F87U-42WF", "thermostat", "THERMOSTAT SENSI WI-FI PROGRAMMABLE UNIVERSAL 4H/2C 24V", LOW, 88.5, [14, 12, 6],
      ["sensi", "sensi wifi thermostat", "sensi stat"], { replaces: [["Emerson", "ST55"]] }],
  ]),
  ...shelf(JOHNSON, [
    ["A419ABC-1C", "temperature control", "TEMP CONTROL ELECTRONIC SPDT 120/240V W/SENSOR N1", { volts: "120/240" }, 74.8, [0, 0, 0],
      ["a419", "walk in cooler control", "line voltage digital temp control"], {
        subs: [["JCI-A421ABC-02C", "upgrade", "Johnson's replacement for the A419, same voltage and SPDT output with a wider range."]],
      }],
    ["A421ABC-02C", "temperature control", "TEMP CONTROL ELECTRONIC SPDT 120/208/240V W/A99 SENSOR N1", { volts: "120/240" }, 83.5, [8, 9, 3],
      ["a421", "penn a421"], {
        subs: [["RAN-ETC-111000-000", "equivalent", "Same single stage SPDT control on 120 or 240 V. The sensor comes with it."]],
      }],
  ]),
  ...shelf(RANCO, [
    ["ETC-111000-000", "temperature control", "TEMP CONTROL ELECTRONIC SINGLE STAGE SPDT 120/240V W/SENSOR N1", { volts: "120/240" }, 76.4, [11, 7, 9],
      ["ranco etc", "etc 111000", "ranco electronic control"], {
        subs: [["JCI-A421ABC-02C", "equivalent", "Same single stage SPDT control on 120 or 240 V. The sensor comes with it."]],
      }],
  ]),
];
