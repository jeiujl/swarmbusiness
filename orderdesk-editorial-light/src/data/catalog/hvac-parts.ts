import type { Sku } from "@/lib/types";
import { shelf, type Family } from "./build";

const maker = (code: string, brand: string, leadDays: number, listAt = 2.26): Omit<Family, "kind"> => ({
  category: "hvac-parts", code, brand, leadDays, listAt,
});

const V24 = { volts: "24" } as const;
const V120 = { volts: "120" } as const;

export const HVAC_PARTS: Sku[] = [
  ...shelf(maker("WRO", "White-Rodgers", 5), [
    ["50A55-843", "control board", "CONTROL BOARD FURNACE UNIVERSAL HSI SILICON CARBIDE 120V", V120, 94.5, [9, 6, 0],
      ["universal furnace board", "white rodgers universal board"], {
        subs: [["WRO-50M56X-843", "equivalent",
          "Also a universal hot surface board, set up from a phone. It comes with a nitride ignitor, so change both together."]],
      }],
    ["50M56X-843", "control board", "CONTROL BOARD FURNACE UNIVERSAL HSI KIT W/21D64-2 IGNITOR 120V", V120, 88.2, [7, 5, 3],
      ["universal hsi board kit"], { replaces: [["White-Rodgers", "50M56U-843"]] }],
    ["21D64-2", "ignitor", "IGNITOR HOT SURFACE UNIVERSAL NITRIDE KIT 120V", V120, 31.8, [26, 17, 13],
      ["universal hot surface ignitor", "nitride ignitor", "universal hsi ignitor"]],
    ["36J22-214", "gas valve", `GAS VALVE SINGLE STAGE FAST OPEN HSI/DSI 1/2" X 1/2" 24V`, { ...V24, size: "1/2" }, 83.6, [8, 5, 0],
      ["1/2 gas valve 24v", "single stage gas valve 1/2"]],
    ["760-401", "flame sensor", `FLAME SENSOR UNIVERSAL REMOTE MOUNT 30" LEAD`, {}, 8.9, [22, 14, 11],
      ["universal flame sensor", "flame rod"], {
        replaces: [["Supco", "FLS401"], ["Packard", "PFS401"], ["MARS", "67970"]],
      }],
  ]),
  ...shelf(maker("HON", "Honeywell", 4), [
    ["S8610U3009", "ignition module", "IGNITION MODULE UNIVERSAL INTERMITTENT PILOT 24V", V24, 73.4, [8, 6, 3],
      ["spark ignition module", "intermittent pilot module"]],
    ["S8910U3000", "ignition module", "IGNITION MODULE UNIVERSAL HOT SURFACE 24V", V24, 81.7, [0, 0, 0], ["hsi module", "hot surface module"],
      { replaces: [["Honeywell", "S8910U1000"]] }],
    ["VR8345M4302", "gas valve", `GAS VALVE UNIVERSAL ELECTRONIC IGNITION 3/4" X 3/4" STD OPEN 24V`, { ...V24, size: "3/4" }, 117, [7, 5, 4],
      ["3/4 gas valve 24v", "universal gas valve 3/4"]],
    ["VR8200A2132", "gas valve", `GAS VALVE STANDING PILOT 1/2" X 1/2" STD OPEN 24V`, { ...V24, size: "1/2" }, 78.6, [6, 4, 5],
      ["standing pilot gas valve"]],
    ["AT72D1683", "transformer", "TRANSFORMER CONTROL 40VA 120V PRI 24V SEC MULTI MOUNT", { volts: "120", coil: "24" }, 17.4, [31, 22, 16],
      ["40va transformer 120v", "honeywell 40va transformer"], {
        subs: [["PKD-PF42440", "upgrade", "Same 40 VA and 24 V output with 208 and 240 V taps added. Cap the leads you do not use."]],
      }],
    ["Q340A1090", "thermocouple", `THERMOCOUPLE UNIVERSAL 36" 30MV`, {}, 7.35, [44, 28, 37], ["36 inch thermocouple", "36 thermocouple honeywell"], {
      subs: [["ROB-1980-036", "equivalent", "Same 36 in lead and 30 mV output from another maker. Fits the usual pilot brackets."]],
    }],
    ["R845A1030", "switching relay", "RELAY SWITCHING HYDRONIC DPST W/TRANSFORMER 120V", V120, 74.8, [4, 2, 6], ["circulator relay", "hydronic relay"], {
      subs: [["TAC-SR501-5", "equivalent", "Also a one zone, 120 V circulator relay with its own transformer. The terminals are laid out differently."]],
    }],
    ["V8043E1012", "zone valve", `ZONE VALVE 3/4" SWEAT 2 WAY W/END SWITCH 24V LEADS`, { ...V24, size: "3/4" }, 67.5, [16, 9, 19],
      ["3/4 zone valve", "honeywell zone valve"], {
        subs: [["HON-V8043F1036", "equivalent", "Same valve and end switch with a terminal block instead of lead wires."]],
      }],
    ["V8043F1036", "zone valve", `ZONE VALVE 3/4" SWEAT 2 WAY W/END SWITCH 24V TERMINALS`, { ...V24, size: "3/4" }, 71.9, [7, 3, 8],
      ["3/4 zone valve terminals"], {
        subs: [["HON-V8043E1012", "equivalent", "Same valve and end switch with lead wires instead of a terminal block."]],
      }],
    ["L8148E1265", "aquastat", "AQUASTAT RELAY HIGH LIMIT AND CIRCULATOR CONTROL 120V", V120, 109, [3, 1, 4], ["aquastat relay", "boiler aquastat"]],
  ]),
  ...shelf(maker("PKD", "Packard", 3), [
    ["PF42440", "transformer", "TRANSFORMER CONTROL 40VA 120/208/240V PRI 24V SEC FOOT MOUNT", { volts: "120/208/240", coil: "24" }, 13.2,
      [67, 43, 38], ["40va transformer", "24v transformer 40va", "40 va multi tap transformer"], {
        subs: [["PKD-PF52475", "upgrade", "Same primary taps plus 480 V, and 75 VA instead of 40. Larger body, so check the space."]],
      }],
    ["PF52475", "transformer", "TRANSFORMER CONTROL 75VA 120/208/240/480V PRI 24V SEC W/BREAKER",
      { volts: "120/208/240/480", coil: "24" }, 26.8, [19, 14, 9], ["75va transformer", "24v transformer 75va"]],
  ]),
  ...shelf(maker("ROB", "Robertshaw", 6), [
    ["1980-036", "thermocouple", `THERMOCOUPLE SNAP FIT 36" 30MV`, {}, 5.65, [27, 11, 23], ["36 inch thermocouple", "robertshaw 36 thermocouple"], {
      subs: [["HON-Q340A1090", "equivalent", "Same 36 in lead and 30 mV output from another maker. Fits the usual pilot brackets."]],
    }],
  ]),
  ...shelf(maker("PAR", "Paragon", 7), [
    ["8145-20", "defrost timer", "TIMER DEFROST 208/240V 24HR", { volts: "208/240" }, 71.6, [5, 4, 2],
      ["defrost timer 240v", "freezer defrost clock"]],
  ]),
  ...shelf(maker("ICM", "ICM", 5), [
    ["ICM203", "timer", "TIMER DELAY ON BREAK 18-240VAC ADJ", { volts: "24/240" }, 13.8, [18, 11, 7], ["delay on break timer", "anti short cycle timer"], {
      replaces: [["MARS", "32392"]],
    }],
    ["ICM102", "timer", "TIMER DELAY ON MAKE 18-240VAC ADJ", { volts: "24/240" }, 14.1, [0, 0, 0], ["delay on make timer"]],
    ["ICM450A", "phase monitor", "MONITOR 3 PHASE VOLTAGE 190-630VAC W/DISPLAY", { phase: 3 }, 119, [3, 4, 1],
      ["3 phase monitor", "phase loss monitor"]],
  ]),
  ...shelf(maker("SPO", "Sporlan", 4), [
    ["C-083-S", "filter drier", `FILTER DRIER LIQUID LINE 3/8" ODF SWEAT 8 CU IN`, { size: "3/8" }, 16.9, [36, 24, 15],
      ["3/8 liquid line drier", "083 drier sweat"], {
        subs: [
          ["EME-EK-083S", "direct", "Same 3/8 in solder ends, 8 cubic inch core and one-way flow, from another maker."],
          ["SPO-C-163-S", "upgrade", "Same ends with twice the core. The shell is longer, so check the space."],
        ],
        replaces: [["Danfoss", "DML083S"]],
      }],
    ["C-163-S", "filter drier", `FILTER DRIER LIQUID LINE 3/8" ODF SWEAT 16 CU IN`, { size: "3/8" }, 21.3, [23, 17, 9],
      ["3/8 large liquid line drier", "163 drier sweat"], {
        subs: [["EME-EK-163S", "direct", "Same 3/8 in solder ends, 16 cubic inch core and one-way flow, from another maker."]],
        replaces: [["Danfoss", "DML163S"]],
      }],
    ["SA-13S", "sight glass", `SIGHT GLASS MOISTURE INDICATOR 3/8" ODF SWEAT`, { size: "3/8" }, 23.1, [12, 9, 5],
      ["3/8 sight glass", "moisture indicator 3/8"]],
  ]),
  ...shelf(maker("EME", "Emerson", 5), [
    ["EK-083S", "filter drier", `FILTER DRIER LIQUID LINE 3/8" ODF SWEAT 8 CU IN`, { size: "3/8" }, 14.8, [14, 12, 6], ["ek083s"], {
      subs: [["SPO-C-083-S", "direct", "Same 3/8 in solder ends, 8 cubic inch core and one-way flow, from another maker."]],
    }],
    ["EK-163S", "filter drier", `FILTER DRIER LIQUID LINE 3/8" ODF SWEAT 16 CU IN`, { size: "3/8" }, 18.7, [0, 0, 0], ["ek163s"], {
      subs: [["SPO-C-163-S", "direct", "Same 3/8 in solder ends, 16 cubic inch core and one-way flow, from another maker."]],
    }],
    ["BFK-083S", "filter drier", `FILTER DRIER HEAT PUMP BI-FLOW 3/8" ODF SWEAT 8 CU IN`, { size: "3/8" }, 25.6, [17, 11, 8],
      ["3/8 heat pump drier", "bi flow drier 3/8", "reversible drier"]],
  ]),
  ...shelf(maker("LGP", "Little Giant", 5, 2.18), [
    ["VCMA-15ULS", "condensate pump", "CONDENSATE PUMP 1/50HP 15FT LIFT 115V W/SAFETY SWITCH", V120, 44.7, [0, 0, 0],
      ["15 ft condensate pump"], {
        subs: [["LGP-VCMA-20ULS", "upgrade", "Same tank and outlet with 20 ft of lift instead of 15."]],
      }],
    ["VCMA-20ULS", "condensate pump", "CONDENSATE PUMP 1/30HP 20FT LIFT 115V W/SAFETY SWITCH", V120, 51.9, [29, 18, 14],
      ["condensate pump", "little giant condensate pump", "ac condensate pump 115v"]],
  ]),
  ...shelf(maker("REC", "RectorSeal", 4), [
    ["SS1", "float switch", `FLOAT SWITCH CONDENSATE INLINE PRIMARY DRAIN 3/4" PVC 24V`, { ...V24, size: "3/4" }, 14.3, [33, 19, 12],
      ["safe t switch", "inline float switch", "ss1 safe t switch"]],
    ["SS2", "float switch", `FLOAT SWITCH CONDENSATE AUXILIARY DRAIN PORT 3/4" 24V`, { ...V24, size: "3/4" }, 14.9, [28, 16, 11],
      ["secondary drain float switch", "ss2 safe t switch"]],
  ]),
  ...shelf(maker("TAC", "Taco", 5, 2.12), [
    ["007-F5", "circulator", "CIRCULATOR PUMP 1/25HP 115V CAST IRON FLANGED", V120, 95.8, [11, 6, 13], ["taco 007", "007 circulator", "007 pump"], {
      subs: [["GRU-UPS15-58FRC", "equivalent",
        "Same flanges with three speeds that cover the 007 curve. Set the speed at start-up. The Grundfos has a built-in check valve."]],
    }],
    ["SR501-5", "switching relay", "RELAY SWITCHING 1 ZONE CIRCULATOR CONTROL 120V", V120, 62.4, [5, 3, 7], ["single zone relay", "taco 1 zone relay"], {
      replaces: [["Taco", "SR501-4"]],
      subs: [["HON-R845A1030", "equivalent", "Also a one zone, 120 V circulator relay with its own transformer. The terminals are laid out differently."]],
    }],
  ]),
  ...shelf(maker("GRU", "Grundfos", 5, 2.12), [
    ["UPS15-58FRC", "circulator", "CIRCULATOR PUMP 3 SPEED 115V CAST IRON ROTATED FLANGE W/CHECK VALVE", V120, 93.2, [7, 5, 9],
      ["ups15-58", "grundfos 3 speed", "3 speed circulator"], {
        subs: [["TAC-007-F5", "equivalent",
          "Same flanges, one fixed speed. Suits loops that ran at medium or high. The Grundfos has a built-in check valve, this one has none."]],
      }],
  ]),
  ...shelf(maker("AMT", "Amtrol", 6, 2.12), [
    ["EX-30", "expansion tank", `TANK EXPANSION HYDRONIC 4.4 GAL 1/2" MNPT`, { size: "1/2" }, 47.6, [9, 4, 12],
      ["extrol 30", "boiler expansion tank", "number 30 extrol"]],
  ]),
  ...shelf(maker("WAT", "Watts", 6, 2.12), [
    ["1156F", "feed valve", `VALVE BOILER FEED PRESSURE REDUCING 1/2" NPT 15PSI`, { size: "1/2" }, 53.8, [6, 3, 7],
      ["boiler fill valve", "boiler feed valve", "water feeder prv", "auto fill valve"]],
  ]),
  ...shelf(maker("APR", "Aprilaire", 5, 2.12), [
    ["600M", "humidifier", "HUMIDIFIER BYPASS 24V MANUAL HUMIDISTAT", V24, 139, [7, 5, 3], ["aprilaire 600", "bypass humidifier"]],
  ]),
  ...shelf(maker("DIV", "DiversiTech", 4, 2.2), [
    ["UC3636-3", "equipment pad", "EQUIPMENT PAD CONDENSER 36X36X3 ULTRALITE", { dims: "36x36x3" }, 38.4, [22, 14, 9],
      ["36x36 condenser pad", "36 by 36 pad", "ac pad 36x36"]],
    ["WHIP-050-6-10", "ac whip", `WHIP AC LIQUIDTIGHT 1/2" X 6FT 10/2 W/GROUND`, { size: "1/2", lengthFt: 6, awg: "10" }, 13.4, [61, 38, 27],
      ["1/2 ac whip", "6 ft ac whip", "30 amp whip"], {
        subs: [["DIV-WHIP-075-6-8", "upgrade", "Same 6 ft whip with 8 gauge wire. It needs a 3/4 in knockout at both ends."]],
      }],
    ["WHIP-075-6-8", "ac whip", `WHIP AC LIQUIDTIGHT 3/4" X 6FT 8/2 W/GROUND`, { size: "3/4", lengthFt: 6, awg: "8" }, 18.9, [47, 26, 19],
      ["3/4 ac whip", "3/4 whip 6 ft", "40 amp whip"]],
    ["DTK113B", "condensate trap", `TRAP CONDENSATE KIT PVC 3/4" W/CLEANOUT AND BRUSH`, { size: "3/4", material: "PVC" }, 6.2, [25, 17, 13],
      ["ez trap", "3/4 condensate trap", "p trap for condensate"]],
  ]),
];
