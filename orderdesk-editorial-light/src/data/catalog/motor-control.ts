import type { Sku } from "@/lib/types";
import { item, shelf, type Cross, type Family, type OnHand, type Own } from "./build";

const SHARED = { category: "motor-control" } as const;

/** Coil voltage as it is printed on the box. */
const COIL_PRINT = { "24": "24VAC", "120": "120VAC", "208/240": "208-240VAC" } as const;
type Coil = keyof typeof COIL_PRINT;

const PACKARD: Family = {
  ...SHARED, code: "PKD", brand: "Packard", kind: "contactor", leadDays: 4, listAt: 2.05,
};

/** Definite-purpose contactors for condensing units and heat strips. */
const contactor = (
  mpn: string,
  poles: number,
  amps: number,
  coil: Coil,
  cost: number,
  stock: OnHand,
  replaces: Cross[],
  own?: Own,
): Sku => {
  const volts = coil === "208/240" ? "240" : coil;
  return item(
    PACKARD,
    mpn,
    `CONTACTOR DP ${poles}P ${amps}A ${COIL_PRINT[coil]} COIL`,
    { amps, poles, coil },
    cost,
    stock,
    {
      aliases: [`${poles} pole ${amps} amp ${volts}v contactor`, `${poles}p${amps} ${volts}v coil`],
      replaces,
      ...own,
    },
  );
};

const TESYS: Family = {
  ...SHARED, code: "SCH", brand: "Schneider Electric", kind: "iec contactor", leadDays: 5, listAt: 1.98,
};

/** TeSys D contactors. The last two characters name the coil: G7 is 120 VAC, B7 is 24 VAC. */
const iec = (
  amps: number,
  suffix: "G7" | "B7",
  cost: number,
  stock: OnHand,
  replaces: Cross[],
  own?: Own,
): Sku => {
  const coil = suffix === "G7" ? "120" : "24";
  const mpn = `LC1D${String(amps).padStart(2, "0")}${suffix}`;
  return item(
    TESYS,
    mpn,
    `CONTACTOR IEC TESYS D 3P ${amps}A ${coil}VAC COIL 1NO/1NC AUX`,
    { amps, poles: 3, phase: 3, coil },
    cost,
    stock,
    { aliases: [`iec contactor ${amps} amp ${coil}v`, `d${String(amps).padStart(2, "0")} contactor ${coil}v`], replaces, ...own },
  );
};

const overload = (mpn: string, from: number, to: number, cost: number, stock: OnHand): Sku =>
  item(
    { ...TESYS, kind: "overload relay" },
    mpn,
    `OVERLOAD RELAY TESYS LRD 3P ${from}-${to}A CLASS 10A`,
    { amps: to, poles: 3 },
    cost,
    stock,
    { aliases: [`${from}-${to} amp overload`, `${from} to ${to} amp overload relay`] },
  );

const heater = (code: string, cost: number, stock: OnHand): Sku =>
  item(
    { ...SHARED, code: "SQD", brand: "Square D", kind: "overload heater", leadDays: 6, listAt: 1.9 },
    code,
    `THERMAL UNIT MELTING ALLOY ${code} TYPE S STARTER`,
    { code },
    cost,
    stock,
    { aliases: [`${code.toLowerCase()} heater`, `${code.toLowerCase()} heater element`, `${code.toLowerCase()} thermal unit`] },
  );

const SAME_FRAME = "Same mounting base, poles and coil voltage, with 40 A contacts instead of 30.";

export const MOTOR_CONTROL: Sku[] = [
  contactor("C140A", 1, 40, "24", 9.35, [46, 31, 24], [["Eaton", "C25ANF140T"], ["MARS", "17415"]], {
    subs: [["PKD-C240A", "equivalent",
      "Same 40 A and 24 V coil, but it opens both legs. If the unit warms its crankcase through the shunt, add a jumper."]],
  }),
  contactor("C230A", 2, 30, "24", 10.9, [62, 44, 29], [
    ["Eaton", "C25BNB230T"], ["MARS", "17325"], ["Square D", "8910DPA32V14"],
  ], { subs: [["PKD-C240A", "upgrade", SAME_FRAME]] }),
  contactor("C230B", 2, 30, "120", 11.45, [17, 9, 0], [["Eaton", "C25BNB230A"], ["Square D", "8910DPA32V02"]]),
  contactor("C230C", 2, 30, "208/240", 11.2, [14, 8, 6], [
    ["Eaton", "C25BNB230B"], ["MARS", "17327"], ["Square D", "8910DPA32V09"],
  ], { subs: [["PKD-C240C", "upgrade", SAME_FRAME]] }),
  contactor("C240A", 2, 40, "24", 12.65, [51, 37, 22], [["Eaton", "C25BNB240T"], ["Square D", "8910DPA42V14"]]),
  contactor("C240C", 2, 40, "208/240", 12.95, [11, 6, 3], [["Eaton", "C25BNB240B"], ["Square D", "8910DPA42V09"]]),
  contactor("C330A", 3, 30, "24", 22.8, [0, 0, 0], [
    ["Eaton", "C25DND330T"], ["MARS", "17335"], ["Square D", "8910DPA33V14"],
  ], { subs: [["PKD-C340A", "upgrade", SAME_FRAME]] }),
  contactor("C330B", 3, 30, "120", 23.6, [8, 4, 0], [["Eaton", "C25DND330A"], ["Square D", "8910DPA33V02"]]),
  contactor("C330C", 3, 30, "208/240", 23.15, [6, 5, 2], [
    ["Eaton", "C25DND330B"], ["Square D", "8910DPA33V09"],
  ], { subs: [["PKD-C340C", "upgrade", SAME_FRAME]] }),
  contactor("C340A", 3, 40, "24", 27.4, [16, 12, 7], [
    ["Eaton", "C25DND340T"], ["MARS", "17435"], ["Square D", "8910DPA43V14"],
  ], { subs: [["PKD-C360A", "upgrade", "Same poles and coil with 60 A contacts. The frame is larger, so check the mounting holes."]] }),
  contactor("C340C", 3, 40, "208/240", 27.95, [5, 3, 0], [["Eaton", "C25DND340B"], ["Square D", "8910DPA43V09"]]),
  contactor("C360A", 3, 60, "24", 58.6, [3, 2, 1], [["MARS", "17635"], ["Square D", "8910DPA63V14"]]),

  iec(9, "G7", 38.4, [11, 14, 5], [
    ["Allen-Bradley", "100-C09D10"], ["Eaton", "XTCE009B10A"], ["ABB", "AF09-30-10-13"],
  ], {
    subs: [["SCH-LC1D12G7", "upgrade", "Same width, coil and overload relay fit, rated 12 A instead of 9."]],
  }),
  iec(12, "G7", 43.9, [9, 12, 3], [
    ["Allen-Bradley", "100-C12D10"], ["Eaton", "XTCE012B10A"], ["ABB", "AF12-30-10-13"],
  ], {
    subs: [["SCH-LC1D18G7", "upgrade", "Same width, coil and overload relay fit, rated 18 A instead of 12."]],
  }),
  iec(18, "G7", 57.2, [7, 9, 0], [
    ["Allen-Bradley", "100-C16D10"], ["Eaton", "XTCE018C10A"], ["Siemens", "3RT2025-1AK60"],
  ], {
    subs: [["SCH-LC1D25G7", "upgrade", "Same width, coil and overload relay fit, rated 25 A instead of 18."]],
  }),
  iec(25, "G7", 74.8, [6, 8, 2], [
    ["Allen-Bradley", "100-C23D10"], ["Eaton", "XTCE025C10A"], ["Siemens", "3RT2026-1AK60"],
  ], {
    subs: [["SCH-LC1D32G7", "upgrade", "Same width, coil and overload relay fit, rated 32 A instead of 25."]],
  }),
  iec(32, "G7", 96.5, [3, 5, 0], [
    ["Allen-Bradley", "100-C30D10"], ["Eaton", "XTCE032C10A"], ["Siemens", "3RT2027-1AK60"],
  ]),
  iec(25, "B7", 75.6, [0, 0, 0], [["Eaton", "XTCE025C10T"]]),

  overload("LRD08", 2.5, 4, 36.2, [5, 7, 2]),
  overload("LRD10", 4, 6, 36.2, [6, 8, 3]),
  overload("LRD12", 5.5, 8, 36.2, [0, 0, 0]),
  overload("LRD14", 7, 10, 36.4, [7, 6, 2]),
  overload("LRD16", 9, 13, 36.4, [3, 5, 1]),
  overload("LRD21", 12, 18, 41.5, [4, 4, 0]),
  overload("LRD32", 23, 32, 54.8, [2, 3, 0]),

  ...shelf({ ...SHARED, code: "SQD", brand: "Square D", leadDays: 7, listAt: 1.88 }, [
    ["8536SBG2V02S", "motor starter", "STARTER NEMA SIZE 0 3P 18A 120V COIL N1 ENCL MELTING ALLOY",
      { size: "0", amps: 18, poles: 3, phase: 3, coil: "120" }, 286, [0, 0, 0],
      ["size 0 starter 120v coil", "size 0 mag starter"], {
        subs: [["SQD-8536SCG3V02S", "upgrade", "Same type 1 enclosure and coil, one NEMA size larger. Pick the thermal units from the size 1 table."]],
        replaces: [["Allen-Bradley", "509-AAD"]],
      }],
    ["8536SCO3V02S", "motor starter", "STARTER NEMA SIZE 1 3P 27A 120V COIL OPEN MELTING ALLOY",
      { size: "1", amps: 27, poles: 3, phase: 3, coil: "120" }, 268, [3, 1, 1],
      ["size 1 starter open 120v coil", "open size 1 starter"], {
        subs: [["SQD-8536SCG3V02S", "upgrade", "Same size 1 starter and coil, already in a type 1 enclosure. It takes more room than the open one."]],
        replaces: [["Allen-Bradley", "509-BOD"], ["Eaton", "AN16DN0AB"]],
      }],
    ["8536SCG3V02S", "motor starter", "STARTER NEMA SIZE 1 3P 27A 120V COIL N1 ENCL MELTING ALLOY",
      { size: "1", amps: 27, poles: 3, phase: 3, coil: "120" }, 342, [2, 0, 1],
      ["size 1 starter 120v coil", "size 1 mag starter enclosed"], { replaces: [["Allen-Bradley", "509-BAD"]] }],
  ]),
  heater("B9.10", 21.4, [9, 6, 3]),
  heater("B19.5", 21.4, [12, 0, 6]),

  ...shelf({ ...SHARED, code: "WRO", brand: "White-Rodgers", leadDays: 4, listAt: 2.02 }, [
    ["90-340", "relay", "RELAY FAN DPDT 24VAC COIL SEMI-ENCLOSED", { poles: 2, coil: "24" }, 15.2, [24, 15, 13],
      ["24v fan relay", "24 volt dpdt fan relay", "fan center relay 24v"]],
    ["90-341", "relay", "RELAY FAN DPDT 120VAC COIL SEMI-ENCLOSED", { poles: 2, coil: "120" }, 15.9, [11, 6, 4],
      ["120v fan relay", "120 volt dpdt fan relay"]],
  ]),
  ...shelf({ ...SHARED, code: "IDC", brand: "IDEC", leadDays: 6, listAt: 1.94 }, [
    ["RH2B-UAC120V", "relay", "RELAY PLUG-IN DPDT 10A 120VAC COIL BLADE", { amps: 10, poles: 2, coil: "120" }, 7.65, [28, 34, 9],
      ["120v ice cube relay", "8 blade ice cube relay 120v", "dpdt cube relay 120v"]],
    ["RH2B-UAC24V", "relay", "RELAY PLUG-IN DPDT 10A 24VAC COIL BLADE", { amps: 10, poles: 2, coil: "24" }, 7.65, [22, 29, 0],
      ["24v ice cube relay", "8 blade ice cube relay 24v", "dpdt cube relay 24v"]],
    ["SH2B-05", "relay socket", "SOCKET RELAY 8 BLADE DPDT DIN RAIL 10A 300V", { amps: 10, poles: 2 }, 5.85, [31, 38, 7],
      ["ice cube relay base", "8 blade relay socket", "cube relay socket"]],
  ]),

  ...shelf({ ...SHARED, code: "SCH", brand: "Schneider Electric", leadDays: 5, listAt: 1.96 }, [
    ["XB4BA31", "pushbutton", "PUSHBUTTON 22MM FLUSH GREEN 1NO METAL", { color: "green" }, 14.8, [13, 17, 4],
      ["22mm green push button", "green start button"]],
    ["XB4BA42", "pushbutton", "PUSHBUTTON 22MM FLUSH RED 1NC METAL", { color: "red" }, 14.8, [12, 15, 3],
      ["22mm red push button", "red stop button"]],
    ["XB4BS8442", "emergency stop", "PUSHBUTTON 22MM E-STOP RED 40MM MUSHROOM TURN RELEASE 1NC", { color: "red" }, 31.6, [6, 9, 2],
      ["22mm e-stop", "red mushroom button", "estop twist release"]],
  ]),
  ...shelf({ ...SHARED, code: "SQD", brand: "Square D", leadDays: 6, listAt: 1.92 }, [
    ["9070T50D1", "control transformer", "TRANSFORMER CONTROL 50VA 240/480V PRI 120V SEC", { volts: "240/480", coil: "120" }, 62.4, [5, 6, 1],
      ["50va control transformer", "50 va 480 to 120 transformer"], {
        subs: [["SQD-9070T100D1", "upgrade", "Same voltages with 100 VA instead of 50. Larger footprint and primary fuse."]],
      }],
    ["9070T100D1", "control transformer", "TRANSFORMER CONTROL 100VA 240/480V PRI 120V SEC", { volts: "240/480", coil: "120" }, 84.7, [4, 5, 0],
      ["100va control transformer", "100 va 480 to 120 transformer"]],
    ["9013FSG2J24", "pressure switch", "SWITCH PRESSURE PUMP 40-60 PSI DPST 1/4 FNPT N1", { poles: 2 }, 23.9, [19, 8, 27],
      ["40/60 pressure switch", "40-60 well pressure switch", "pump pressure switch 40/60"], {
        subs: [["SQD-9013FSG2J21", "equivalent", "Same switch, set to 30-50 at the factory. The range nut brings it up to 40-60."]],
      }],
    ["9013FSG2J21", "pressure switch", "SWITCH PRESSURE PUMP 30-50 PSI DPST 1/4 FNPT N1", { poles: 2 }, 23.9, [14, 5, 21],
      ["30/50 pressure switch", "30-50 well pressure switch", "pump pressure switch 30/50"], {
        subs: [["SQD-9013FSG2J24", "equivalent", "Same switch, set to 40-60 at the factory. The range nut brings it down to 30-50."]],
      }],
  ]),
];
