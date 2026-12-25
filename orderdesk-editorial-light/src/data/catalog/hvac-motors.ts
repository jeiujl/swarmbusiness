import type { Sku } from "@/lib/types";
import { item, shelf, type Cross, type Family, type OnHand, type Own } from "./build";

const HVAC = { category: "hvac-motors", leadDays: 6, listAt: 1.95 } as const;
const US_MOTORS = { ...HVAC, code: "USM", brand: "US Motors" } as const;
const FASCO = { ...HVAC, code: "FAS", brand: "Fasco" } as const;
const CENTURY = { ...HVAC, code: "CEN", brand: "Century" } as const;

const V230 = "208/230";

/** Genteq Evergreen: 61 is 115 V, 62 is 208-230 V, and the last two digits are the horsepower. */
const evergreen = (mpn: string, hp: string, volts: "115" | "208/230", cost: number, stock: OnHand, own?: Own): Sku =>
  item(
    { ...HVAC, code: "GTQ", brand: "Genteq", kind: "blower motor", leadDays: 5 },
    mpn,
    `MOTOR BLOWER ECM EVERGREEN ${hp}HP ${volts.replace("/", "-")}V 48FR`,
    { hp, volts, phase: 1 },
    cost,
    stock,
    { aliases: [`evergreen ${hp} hp ${volts.split("/").at(-1)}v`, `ecm replacement motor ${hp} hp ${volts.split("/").at(-1)}v`], ...own },
  );

/** Baldor Super-E, three phase, 230/460 V, foot mounted, totally enclosed. */
const superE = (mpn: string, hp: string, frame: string, cost: number, stock: OnHand, weg: string): Sku =>
  item(
    { ...HVAC, code: "BAL", brand: "Baldor", kind: "motor", leadDays: 9, listAt: 1.88 } satisfies Family,
    mpn,
    `MOTOR ${hp}HP 1800RPM 3PH 230/460V ${frame} TEFC FOOT PREMIUM EFF`,
    { hp, rpm: 1800, phase: 3, volts: "230/460" },
    cost,
    stock,
    {
      aliases: [`${hp} hp 1800 ${frame.toLowerCase()} motor`, `${hp} hp 3 phase tefc motor`],
      replaces: [["WEG", weg]] satisfies Cross[],
    },
  );

export const HVAC_MOTORS: Sku[] = [
  ...shelf(US_MOTORS, [
    ["1861", "condenser fan motor", "MOTOR CONDENSER FAN 1/3HP 1075RPM 208-230V 1PH 48FR TEAO",
      { hp: "1/3", rpm: 1075, volts: V230, phase: 1 }, 86.4, [16, 9, 7],
      ["1/3 hp condenser fan motor", "1/3 hp 1075 fan motor"], {
        subs: [
          ["FAS-D7908", "equivalent", "Same 1/3 HP, 1075 RPM, 208-230 V, 48 frame. Check rotation and shaft length."],
          ["USM-5462", "equivalent", "Rescue motor wired for 1/3 HP, same speed and voltage. Set the lead for the right horsepower."],
        ],
        replaces: [["Century", "FSE1036SV1"]],
      }],
    ["1868", "condenser fan motor", "MOTOR CONDENSER FAN 3/4HP 1075RPM 208-230V 1PH 48Y TEAO",
      { hp: "3/4", rpm: 1075, volts: V230, phase: 1 }, 148, [4, 3, 1],
      ["3/4 hp condenser fan motor", "3/4 hp 1075 fan motor"]],
    ["5460", "blower motor", "MOTOR BLOWER RESCUE 1/2-1/6HP 1075RPM 115V 1PH 4SPD 48FR OAO",
      { hp: "1/2", rpm: 1075, volts: "115", phase: 1 }, 112, [13, 8, 5],
      ["1/2 hp blower motor 115v", "115v rescue blower motor", "furnace blower motor 1/2 hp 115"]],
    ["5461", "blower motor", "MOTOR BLOWER RESCUE 1/2HP 1075RPM 208-230V 1PH 48FR OAO",
      { hp: "1/2", rpm: 1075, volts: V230, phase: 1 }, 116, [7, 5, 2], ["1/2 hp blower motor 230v", "230v rescue blower motor"]],
    ["5462", "condenser fan motor", "MOTOR CONDENSER FAN RESCUE 1/3-1/6HP 1075RPM 208-230V 1PH 48FR TEAO",
      { hp: "1/3", rpm: 1075, volts: V230, phase: 1 }, 97.5, [21, 13, 11],
      ["rescue condenser fan motor", "universal condenser fan motor", "1/3 to 1/6 condenser motor"], {
        subs: [["CEN-ORM5458BF", "equivalent", "Same 1/3 to 1/6 HP range, 1075 RPM and voltage, with ball bearings. Set the lead for the right horsepower."]],
      }],
    ["5465", "condenser fan motor", "MOTOR CONDENSER FAN RESCUE 1/2-1/5HP 1075RPM 208-230V 1PH 48FR",
      { hp: "1/2", rpm: 1075, volts: V230, phase: 1 }, 121, [8, 6, 0],
      ["1/2 hp condenser fan motor", "1/2 to 1/5 condenser motor"]],
  ]),
  ...shelf(FASCO, [
    ["D7908", "condenser fan motor", "MOTOR CONDENSER FAN 1/3HP 1075RPM 208-230V 1PH 48FR TEAO",
      { hp: "1/3", rpm: 1075, volts: V230, phase: 1 }, 82.9, [11, 6, 4], ["fasco 1/3 condenser motor"], {
        subs: [["USM-1861", "equivalent", "Same 1/3 HP, 1075 RPM, 208-230 V, 48 frame. Check rotation and shaft length."]],
      }],
    ["D7909", "condenser fan motor", "MOTOR CONDENSER FAN 1/4HP 1075RPM 208-230V 1PH 48FR TEAO",
      { hp: "1/4", rpm: 1075, volts: V230, phase: 1 }, 74.6, [14, 8, 6],
      ["1/4 hp condenser fan motor", "1/4 hp 1075 fan motor"], {
        subs: [["USM-5462", "equivalent", "Rescue motor wired for 1/4 HP, same speed and voltage. Set the lead for the right horsepower."]],
      }],
    ["D917", "condenser fan motor", "MOTOR CONDENSER FAN 1/6HP 1075RPM 208-230V 1PH 48FR TEAO",
      { hp: "1/6", rpm: 1075, volts: V230, phase: 1 }, 68.3, [0, 0, 0],
      ["1/6 hp condenser fan motor", "1/6 hp 1075 fan motor"], {
        subs: [["USM-5462", "equivalent", "Rescue motor wired for 1/6 HP, same speed and voltage. Set the lead for the right horsepower."]],
      }],
    ["D923", "blower motor", "MOTOR BLOWER 1/3-1/4-1/5HP 1075RPM 208-230V 1PH 3SPD 48FR OAO",
      { hp: "1/3", rpm: 1075, volts: V230, phase: 1 }, 88.7, [6, 4, 3], ["1/3 hp blower motor 230v", "3 speed blower motor 1/3"]],
  ]),
  ...shelf(CENTURY, [
    ["ORM5458BF", "condenser fan motor", "MOTOR CONDENSER FAN MULTI HP 1/3-1/6HP 1075RPM 208-230V 1PH 48FR BALL BRG",
      { hp: "1/3", rpm: 1075, volts: V230, phase: 1 }, 92.2, [0, 0, 0],
      ["heatmaster condenser fan motor", "century multi hp fan motor"], {
        subs: [["USM-5462", "equivalent", "Same 1/3 to 1/6 HP range, 1075 RPM and voltage. Set the lead for the right horsepower."]],
        replaces: [["Century", "ORM5458"]],
      }],
    ["ORM5488BF", "condenser fan motor", "MOTOR CONDENSER FAN MULTI HP 1/3-1/8HP 825RPM 208-230V 1PH 48FR BALL BRG",
      { hp: "1/3", rpm: 825, volts: V230, phase: 1 }, 98.8, [7, 5, 3],
      ["825 rpm condenser fan motor", "1/3 hp 825 fan motor"]],
  ]),
  evergreen("6103E", "1/3", "115", 164, [5, 4, 2]),
  evergreen("6107E", "3/4", "115", 208, [6, 4, 2], {
    subs: [["GTQ-6110E", "upgrade", "Same Evergreen line and voltage, 1 HP instead of 3/4. It holds the airflow you set."]],
  }),
  evergreen("6110E", "1", "115", 232, [4, 3, 1]),
  evergreen("6203E", "1/3", "208/230", 166, [4, 2, 1], {
    subs: [["GTQ-6205E", "upgrade", "Same Evergreen line and voltage, 1/2 HP instead of 1/3. It holds the airflow you set."]],
  }),
  evergreen("6205E", "1/2", "208/230", 187, [7, 5, 3]),
  superE("EM3546T", "1", "143T", 318, [3, 2, 1], "00118ET3E143T-W22"),
  superE("EM3554T", "1-1/2", "145T", 344, [2, 2, 0], "00158ET3E145T-W22"),
  superE("EM3558T", "2", "145T", 372, [3, 1, 2], "00218ET3E145T-W22"),
  superE("EM3611T", "3", "182T", 436, [2, 2, 1], "00318ET3E182T-W22"),
  superE("EM3615T", "5", "184T", 498, [2, 3, 1], "00518ET3E184T-W22"),
  superE("EM3710T", "7-1/2", "213T", 742, [1, 1, 1], "00718ET3E213T-W22"),
  superE("EM3714T", "10", "215T", 886, [0, 0, 0], "01018ET3E215T-W22"),
  ...shelf({ ...HVAC, code: "BAL", brand: "Baldor", leadDays: 9, listAt: 1.88 }, [
    ["L3507", "motor", "MOTOR 3/4HP 1725RPM 1PH 115/230V 56 TEFC FOOT",
      { hp: "3/4", rpm: 1725, phase: 1, volts: "115/230" }, 296, [3, 1, 2],
      ["3/4 hp single phase motor 56 frame", "3/4 horse 1725 farm motor"], {
        subs: [["BAL-L3510", "upgrade", "Same speed, voltage and foot pattern at 1 HP. The 56H base has both sets of holes."]],
      }],
    ["L3510", "motor", "MOTOR 1HP 1725RPM 1PH 115/230V 56H TEFC FOOT",
      { hp: "1", rpm: 1725, phase: 1, volts: "115/230" }, 338, [2, 2, 1],
      ["1 hp single phase motor 56 frame", "1 horse 1725 farm motor"]],
  ]),
  item({ ...HVAC, code: "LAU", brand: "Lau", kind: "fan blade", leadDays: 7 }, "FB22-3-27-CW",
    `FAN BLADE CONDENSER 22" 3 BLADE 27 DEG CW 1/2" BORE`, { size: "22" }, 34.5, [6, 4, 3],
    { aliases: ["22 condenser fan blade", "22 inch 3 blade fan blade cw"] }),
  item({ ...HVAC, code: "LAU", brand: "Lau", kind: "fan blade", leadDays: 7 }, "FB24-3-27-CW",
    `FAN BLADE CONDENSER 24" 3 BLADE 27 DEG CW 1/2" BORE`, { size: "24" }, 38.2, [5, 2, 0],
    { aliases: ["24 condenser fan blade", "24 inch 3 blade fan blade cw"] }),
];
