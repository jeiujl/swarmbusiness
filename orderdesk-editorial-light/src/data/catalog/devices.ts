import type { Attrs, Sku } from "@/lib/types";
import { item, shelf, type Cross, type OnHand, type Own } from "./build";

const SHARED = { category: "devices" } as const;
const LEVITON = { ...SHARED, code: "LEV", brand: "Leviton", leadDays: 3, listAt: 2.24 };
const HUBBELL = { ...SHARED, code: "HUB", brand: "Hubbell", leadDays: 5, listAt: 2.08 };
const INTERMATIC = { ...SHARED, code: "INT", brand: "Intermatic", leadDays: 5, listAt: 1.96 };
const LUTRON = { ...SHARED, code: "LUT", brand: "Lutron", leadDays: 4, listAt: 1.86 };
const BRK = { ...SHARED, code: "BRK", brand: "BRK", leadDays: 4, listAt: 1.9 };

const w = (amps: number, volts = "125"): Attrs => ({ amps, volts, color: "white" });

/** Pass & Seymour, Hubbell and Eaton, the three other lines contractors ask by number. */
const crosses = (ps: string, hubbell: string, eaton?: string): Own => ({
  replaces: [
    ["Pass & Seymour", ps],
    ["Hubbell", hubbell],
    ...(eaton ? [["Eaton", eaton] as Cross] : []),
  ],
});

/** Twist-lock plugs and connectors, by NEMA number. */
const locking = (
  mpn: string,
  nema: string,
  poles: number,
  amps: number,
  volts: string,
  cost: number,
  stock: OnHand,
): Sku => {
  const part = nema.endsWith("P") ? "plug" : "connector";
  const base = nema.slice(0, -1);
  const female = part === "connector";
  return item(
    { ...HUBBELL, kind: `locking ${part}` },
    `HBL${mpn}`,
    `${part.toUpperCase()} TWIST-LOCK ${nema} ${poles}P ${amps}A ${volts}V`,
    { amps, poles, volts, code: nema },
    cost,
    stock,
    {
      aliases: [`${base} ${female ? "female" : "male"}`, `${base} ${part}`, `${base} twist lock ${part}`],
      replaces: [
        ["Leviton", mpn],
        ["Pass & Seymour", nema.replace("-", "").replace("R", "C")],
      ],
    },
  );
};

export const DEVICES: Sku[] = [
  ...shelf(LEVITON, [
    ["T5320-W", "receptacle", "RECEPTACLE DUPLEX TR 5-15R 15A 125V WHITE", w(15), 0.96, [583, 347, 262],
      ["15 amp receptacle white", "15a tr duplex white", "white outlet 15 amp"], {
        replaces: [["Pass & Seymour", "3232TRW"], ["Eaton", "TR270W"]],
      }],
    ["T5320-I", "receptacle", "RECEPTACLE DUPLEX TR 5-15R 15A 125V IVORY", { ...w(15), color: "ivory" }, 0.96, [112, 48, 57],
      ["15 amp receptacle ivory", "15a tr duplex ivory"], {
        replaces: [["Pass & Seymour", "3232TRI"], ["Eaton", "TR270V"]],
      }],
    ["BR20-W", "receptacle", "RECEPTACLE DUPLEX COMM SPEC 5-20R 20A 125V WHITE", w(20), 2.41, [418, 296, 174],
      ["20 amp receptacle white", "20a commercial duplex white", "spec grade 20a white"], {
        subs: [["LEV-5362-W", "upgrade", "Industrial grade 5-20R in the same color. Heavier contacts, same box and plate."]],
        replaces: [["Hubbell", "BR20WHI"]],
      }],
    ["BR20-I", "receptacle", "RECEPTACLE DUPLEX COMM SPEC 5-20R 20A 125V IVORY", { ...w(20), color: "ivory" }, 2.41, [0, 0, 0],
      ["20 amp receptacle ivory", "20a commercial duplex ivory"], {
        replaces: [["Hubbell", "BR20I"]],
      }],
    ["5362-W", "receptacle", "RECEPTACLE DUPLEX INDUSTRIAL 5-20R 20A 125V WHITE", w(20), 6.18, [84, 57, 26],
      ["20a industrial receptacle white", "5362 white"], {
        subs: [["LEV-8300-W", "upgrade", "Hospital grade 5-20R, a step above industrial. Same box, same plate, green dot on the face."]],
        replaces: [["Hubbell", "HBL5362W"]],
      }],
    ["8300-W", "receptacle", "RECEPTACLE DUPLEX HOSPITAL GRADE 5-20R 20A 125V WHITE", w(20), 10.35, [47, 72, 11],
      ["hospital grade receptacle white", "green dot receptacle white", "hosp grade 20a white"], {
        replaces: [["Hubbell", "HBL8300HW"]],
      }],
    ["T5325-W", "decora receptacle", "RECEPTACLE DECORA DUPLEX TR 5-15R 15A 125V WHITE", w(15), 1.83, [274, 158, 121],
      ["15 amp decora receptacle white", "decora outlet 15a white"], {
        replaces: [["Pass & Seymour", "885TRW"], ["Eaton", "TR1107W"]],
      }],
    ["T5825-W", "decora receptacle", "RECEPTACLE DECORA DUPLEX TR 5-20R 20A 125V WHITE", w(20), 3.05, [131, 87, 44],
      ["20 amp decora receptacle white", "decora outlet 20a white"]],
    ["GFNT1-W", "gfci receptacle", "RECEPTACLE GFCI SELF-TEST 5-15R 15A 125V WHITE", w(15), 13.7, [76, 41, 38],
      ["15 amp gfci white", "15a gfi white", "15a ground fault outlet white"], {
        replaces: [["Hubbell", "GFRST15W"], ["Pass & Seymour", "1597W"], ["Eaton", "SGF15W"]],
      }],
    ["GFNT2-W", "gfci receptacle", "RECEPTACLE GFCI SELF-TEST 5-20R 20A 125V WHITE", w(20), 14.85, [142, 94, 61],
      ["20 amp gfci white", "20a gfi white", "20a ground fault outlet white"], {
        subs: [["LEV-GFTR2-W", "upgrade", "Same self-test 20 A GFCI with tamper-resistant shutters added."]],
        replaces: [["Hubbell", "GFRST20W"], ["Pass & Seymour", "2097W"], ["Eaton", "SGF20W"]],
      }],
    ["GFTR2-W", "gfci receptacle", "RECEPTACLE GFCI SELF-TEST TR 5-20R 20A 125V WHITE", w(20), 16.9, [89, 53, 37],
      ["20 amp tamper resistant gfci white", "20a tr gfci white"], {
        subs: [["LEV-GFWT2-W", "upgrade", "Same tamper-resistant 20 A GFCI with weather-resistant parts added. Fine indoors."]],
        replaces: [["Hubbell", "GFTRST20W"], ["Pass & Seymour", "2097TRW"], ["Eaton", "TRSGF20W"]],
      }],
    ["GFWT2-W", "gfci receptacle", "RECEPTACLE GFCI SELF-TEST WR/TR 5-20R 20A 125V WHITE", w(20), 19.6, [51, 24, 29],
      ["weather resistant gfci white", "outdoor gfci 20a white", "20a wr gfci white"], {
        replaces: [["Hubbell", "GFTWRST20W"], ["Pass & Seymour", "2097TRWRW"]],
      }],
    ["AGTR2-W", "gfci receptacle", "RECEPTACLE DUAL FUNCTION AFCI/GFCI TR 5-20R 20A 125V WHITE", w(20), 34.2, [0, 0, 0],
      ["dual function receptacle white", "afci gfci outlet white"]],
    ["T5631-2W", "usb receptacle", "RECEPTACLE DUPLEX TR 5-15R 15A 125V W/USB CHARGER WHITE", w(15), 15.1, [23, 17, 6],
      ["usb outlet white", "usb receptacle white"], { replaces: [["Leviton", "T5632-W"]] }],
    ["278", "receptacle", "RECEPTACLE DRYER FLUSH 14-30R 30A 125/250V BLACK",
      { amps: 30, volts: "125/250", color: "black", code: "14-30R" }, 9.15, [18, 7, 11],
      ["dryer receptacle", "dryer outlet", "14-30r flush"]],
    ["279", "receptacle", "RECEPTACLE RANGE FLUSH 14-50R 50A 125/250V BLACK",
      { amps: 50, volts: "125/250", color: "black", code: "14-50R" }, 9.95, [26, 13, 8],
      ["range receptacle", "range outlet", "14-50r flush"]],

    ["1451-2W", "single pole switch", "SWITCH TOGGLE SP 15A 120V WHITE", w(15, "120"), 0.78, [364, 205, 188],
      ["15 amp single pole switch white", "15a sp switch white"], {
        subs: [["LEV-1221-2W", "upgrade", "Commercial grade toggle rated 20 A instead of 15. Same box and plate."]],
        replaces: [["Pass & Seymour", "660WG"], ["Eaton", "1301-7W"]],
      }],
    ["1453-2W", "three way switch", "SWITCH TOGGLE 3-WAY 15A 120V WHITE", w(15, "120"), 1.38, [217, 124, 109],
      ["15 amp 3 way switch white", "15a three way white"], {
        subs: [["LEV-1223-2W", "upgrade", "Commercial grade 3-way toggle rated 20 A instead of 15. Same box and plate."]],
        replaces: [["Pass & Seymour", "663WG"], ["Eaton", "1303-7W"]],
      }],
    ["1221-2W", "single pole switch", "SWITCH TOGGLE COMM SP 20A 120/277V WHITE", w(20, "120/277"), 4.82, [153, 118, 64],
      ["20 amp single pole switch white", "20a sp commercial switch white"], crosses("PS20AC1W", "HBL1221W")],
    ["1223-2W", "three way switch", "SWITCH TOGGLE COMM 3-WAY 20A 120/277V WHITE", w(20, "120/277"), 6.27, [68, 49, 27],
      ["20 amp 3 way switch white", "20a three way commercial white"], crosses("PS20AC3W", "HBL1223W")],
    ["5601-2W", "decora switch", "SWITCH DECORA ROCKER SP 15A 120/277V WHITE", w(15, "120/277"), 2.17, [232, 137, 98],
      ["decora single pole switch white", "rocker switch sp white"], {
        replaces: [["Pass & Seymour", "TM870W"], ["Eaton", "7501W"]],
      }],
    ["5603-2W", "decora three way switch", "SWITCH DECORA ROCKER 3-WAY 15A 120/277V WHITE", w(15, "120/277"), 3.24, [126, 73, 52],
      ["decora 3 way switch white", "3 way rocker white"], {
        replaces: [["Pass & Seymour", "TM873W"], ["Eaton", "7503W"]],
      }],
    ["ODS10-IDW", "occupancy sensor", "SENSOR OCCUPANCY WALL SWITCH PIR SP 120/277V WHITE", { volts: "120/277", color: "white" }, 27.4, [14, 21, 5],
      ["wall switch occupancy sensor white", "motion sensor switch white"]],

    ["80703-W", "wall plate", "WALLPLATE 1G DUPLEX NYLON WHITE", { gang: 1, color: "white" }, 0.39, [713, 428, 366],
      ["duplex plate white", "receptacle cover plate white", "1 gang duplex plate white"], crosses("TP8W", "P8W", "PJ8W")],
    ["80701-W", "wall plate", "WALLPLATE 1G TOGGLE NYLON WHITE", { gang: 1, color: "white" }, 0.39, [482, 291, 244],
      ["switch plate white", "toggle plate white", "1 gang switch plate white"], crosses("TP1W", "P1W", "PJ1W")],
    ["80401-NW", "wall plate", "WALLPLATE 1G DECORA NYLON WHITE", { gang: 1, color: "white" }, 0.48, [526, 312, 218],
      ["decora plate white", "gfci plate white", "1 gang decora plate white"], crosses("TP26W", "P26W", "PJ26W")],
    ["80409-NW", "wall plate", "WALLPLATE 2G DECORA NYLON WHITE", { gang: 2, color: "white" }, 0.97, [168, 91, 73],
      ["2 gang decora plate white", "double decora plate white"], crosses("TP262W", "P262W", "PJ262W")],
    ["84003-40", "wall plate", "WALLPLATE 1G DUPLEX STAINLESS 302", { gang: 1, material: "stainless" }, 1.47, [241, 316, 83],
      ["stainless duplex plate", "ss receptacle plate"], crosses("SS8", "SS8")],
    ["84001-40", "wall plate", "WALLPLATE 1G TOGGLE STAINLESS 302", { gang: 1, material: "stainless" }, 1.42, [156, 203, 61],
      ["stainless switch plate", "ss toggle plate"], crosses("SS1", "SS1")],
  ]),

  ...shelf(LUTRON, [
    ["DVCL-153P-WH", "dimmer", "DIMMER DIVA LED/CFL 150W 1P/3-WAY 120V WHITE", { volts: "120", color: "white" }, 20.8, [34, 28, 12],
      ["diva led dimmer white", "led dimmer white"]],
    ["MS-OPS2-WH", "occupancy sensor", "SENSOR OCCUPANCY SWITCH MAESTRO 2A SP 120V WHITE", { amps: 2, volts: "120", color: "white" }, 18.2, [19, 24, 0],
      ["maestro occupancy sensor white", "motion switch 2 amp white"]],
  ]),
  ...shelf(INTERMATIC, [
    ["T101", "time clock", "TIME SWITCH 24HR MECHANICAL SPST 40A 120V N1", { amps: 40, volts: "120" }, 58.6, [7, 4, 3],
      ["120v time clock", "24 hour time clock 120v"], {
        subs: [["INT-T103", "upgrade", "Same 120 V 40 A clock and case with a second pole. Leave the extra pole unwired."]],
        replaces: [["Tork", "1101"]],
      }],
    ["T103", "time clock", "TIME SWITCH 24HR MECHANICAL DPST 40A 120V N1", { amps: 40, volts: "120" }, 62.9, [5, 2, 4],
      ["double pole time clock 120v"], { replaces: [["Tork", "1103"]] }],
    ["T104", "time clock", "TIME SWITCH 24HR MECHANICAL DPST 40A 208-277V N1", { amps: 40, volts: "208/277" }, 64.3, [0, 0, 0],
      ["240v time clock", "208/277 time clock"], { replaces: [["Tork", "1104"]] }],
    ["K4121C", "photocell", "PHOTOCONTROL THERMAL STEM MOUNT 1/2 NPSM 1800W 120V", { volts: "120" }, 8.45, [41, 19, 26],
      ["120v photo eye", "stem mount photocell 120v", "120v photocell"], { replaces: [["Tork", "2101"]] }],
  ]),

  locking("2311", "L5-20P", 2, 20, "125", 13.1, [16, 9, 4]),
  locking("2313", "L5-20R", 2, 20, "125", 21.4, [12, 7, 0]),
  locking("2611", "L5-30P", 2, 30, "125", 18.7, [13, 11, 5]),
  locking("2613", "L5-30R", 2, 30, "125", 29.8, [8, 6, 2]),
  locking("2621", "L6-30P", 2, 30, "250", 18.9, [15, 12, 3]),
  locking("2623", "L6-30R", 2, 30, "250", 30.1, [0, 0, 0]),
  locking("2711", "L14-30P", 3, 30, "125/250", 23.6, [21, 14, 10]),
  ...shelf(HUBBELL, [
    ["HBL5266C", "plug", "PLUG STRAIGHT BLADE 5-15P 15A 125V BLACK/WHITE", { amps: 15, volts: "125", code: "5-15P" }, 8.2, [44, 27, 19],
      ["15 amp plug", "5-15p", "15a male cord cap"], {
        replaces: [["Leviton", "5266-C"], ["Pass & Seymour", "PS5266X"]],
      }],
    ["HBL5269C", "connector", "CONNECTOR STRAIGHT BLADE 5-15R 15A 125V BLACK/WHITE", { amps: 15, volts: "125", code: "5-15R" }, 13.6, [36, 21, 14],
      ["15 amp cord connector", "5-15r connector", "15a female cord cap"], {
        replaces: [["Leviton", "5269-C"], ["Pass & Seymour", "PS5269X"]],
      }],
  ]),
  ...shelf(BRK, [
    ["9120B", "smoke alarm", "ALARM SMOKE IONIZATION 120V W/9V BATTERY BACKUP", { volts: "120" }, 14.2, [63, 38, 31],
      ["hardwired smoke detector", "120v smoke detector", "smoke detector battery backup"], {
        subs: [["BRK-SC9120B", "upgrade", "Same maker, plug and interconnect with carbon monoxide sensing added."]],
      }],
    ["SC9120B", "smoke and co alarm", "ALARM SMOKE/CO COMBO 120V W/9V BATTERY BACKUP", { volts: "120" }, 36.8, [27, 15, 12],
      ["smoke co combo", "hardwired smoke co detector", "combo smoke detector"]],
  ]),
];
