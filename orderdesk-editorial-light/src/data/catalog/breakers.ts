import type { Sku } from "@/lib/types";
import { item, type Family, type OnHand, type Own } from "./build";

/**
 * A panel is listed for its own maker's breakers, so nothing here ever stands in
 * for another family. The only swaps are inside one family.
 */
interface Panel extends Pick<Family, "code" | "brand" | "leadDays" | "listAt"> {
  /** Canonical family, as the engine compares it. */
  family: string;
  /** How the box names it. */
  printed: string;
  /** How people say it. */
  said: string;
}

type Poles = 1 | 2 | 3;
type Row = [mpn: string, poles: Poles, amps: number, cost: number, stock: OnHand, own?: Own];

const SPOKEN: Record<Poles, [long: string, short: string]> = {
  1: ["single pole", "sp"],
  2: ["double pole", "dp"],
  3: ["three pole", "3p"],
};

const standard = (panel: Panel, rows: Row[]): Sku[] =>
  rows.map(([mpn, poles, amps, cost, stock, own]) => {
    const volts = poles === 3 ? "240" : "120/240";
    const [long, short] = SPOKEN[poles];
    const { family, printed, said } = panel;
    return item(
      { ...panel, category: "breakers", kind: "breaker" },
      mpn,
      `BREAKER ${poles}P ${amps}A ${volts}V 10KAIC ${printed}`,
      { amps, poles, volts, family },
      cost,
      stock,
      {
        aliases: [
          `${said} ${amps} amp ${long}`,
          `${amps}a ${short} ${said}`,
          `${poles}p${amps} ${said}`,
        ],
        ...own,
      },
    );
  });

const SPECIAL = {
  arc: ["arc fault breaker", "COMB ARC FAULT", "arc fault", "afci"],
  ground: ["gfci breaker", "GFCI 5MA", "ground fault breaker", "gfci breaker"],
  dual: ["dual function breaker", "DUAL FUNCTION AFCI/GFCI", "dual function", "af/gf"],
} as const;

/** Electronic one-pole breakers. */
const special = (
  panel: Panel,
  rows: [mpn: string, type: keyof typeof SPECIAL, amps: number, cost: number, stock: OnHand, own?: Own][],
): Sku[] =>
  rows.map(([mpn, type, amps, cost, stock, own]) => {
    const [kind, printed, long, short] = SPECIAL[type];
    const { family, said } = panel;
    return item(
      { ...panel, category: "breakers", kind },
      mpn,
      `BREAKER 1P ${amps}A 120V 10KAIC ${printed} ${panel.printed}`,
      { amps, poles: 1, volts: "120", family },
      cost,
      stock,
      { aliases: [`${said} ${amps} amp ${long}`, `${amps}a ${short} ${said}`], ...own },
    );
  });

/** Two one-pole 20 A breakers in one space. */
const tandem = (panel: Panel, mpn: string, cost: number, stock: OnHand, own?: Own): Sku =>
  item(
    { ...panel, category: "breakers", kind: "tandem breaker" },
    mpn,
    `BREAKER TANDEM 20/20A 1P 120/240V 10KAIC ${panel.printed}`,
    { amps: 20, poles: 1, volts: "120/240", family: panel.family },
    cost,
    stock,
    {
      aliases: [`${panel.said} 20/20 tandem`, `${panel.said} piggyback 20`, `${panel.said} twin 20`],
      ...own,
    },
  );

const QO: Panel = {
  code: "SQD", brand: "Square D", leadDays: 3, listAt: 2.42,
  family: "QO", printed: "PLUG-ON QO", said: "qo",
};
const HOM: Panel = {
  code: "SQD", brand: "Square D", leadDays: 3, listAt: 2.31,
  family: "HOM", printed: "PLUG-ON HOMELINE HOM", said: "homeline",
};
const BR: Panel = {
  code: "ETN", brand: "Eaton", leadDays: 4, listAt: 2.38,
  family: "BR", printed: "PLUG-ON TYPE BR", said: "br",
};
const CH: Panel = {
  code: "ETN", brand: "Eaton", leadDays: 4, listAt: 2.36,
  family: "CH", printed: "PLUG-ON TYPE CH 3/4IN", said: "ch",
};
const QP: Panel = {
  code: "SIE", brand: "Siemens", leadDays: 5, listAt: 2.4,
  family: "QP", printed: "PLUG-IN TYPE QP", said: "siemens",
};
const QLINE: Panel = {
  code: "GEI", brand: "GE", leadDays: 6, listAt: 2.45,
  family: "Q-LINE", printed: "PLUG-IN Q-LINE THQL", said: "ge",
};

const FOR_ARC =
  "Same arc fault protection plus 5 mA ground fault in one breaker. Same panel, same space.";
const FOR_GROUND =
  "Same 5 mA ground fault protection plus arc fault in one breaker. Same panel, same space.";

/** Siemens closed the Murray line; QP breakers are listed for Murray panels. */
const murray = (mpn: string): Own => ({ replaces: [["Murray", mpn.replace("Q", "MP")]] });

export const BREAKERS: Sku[] = [
  ...standard(QO, [
    ["QO115", 1, 15, 6.04, [212, 88, 47]],
    ["QO120", 1, 20, 6.12, [184, 96, 40]],
    ["QO130", 1, 30, 7.35, [26, 11, 4]],
    ["QO215", 2, 15, 14.08, [17, 6, 3]],
    ["QO220", 2, 20, 14.19, [44, 19, 12]],
    ["QO230", 2, 30, 14.35, [38, 22, 9]],
    ["QO240", 2, 40, 14.92, [23, 14, 5]],
    ["QO250", 2, 50, 15.21, [31, 9, 7]],
    ["QO260", 2, 60, 15.68, [19, 12, 2]],
    ["QO2100", 2, 100, 46.85, [4, 2, 0]],
    ["QO320", 3, 20, 58.4, [6, 0, 3]],
    ["QO330", 3, 30, 58.95, [5, 3, 1]],
    ["QO360", 3, 60, 64.1, [0, 0, 0]],
  ]),
  ...special(QO, [
    ["QO115CAFI", "arc", 15, 41.3, [14, 9, 3], {
      replaces: [["Square D", "QO115AFI"]],
    }],
    ["QO120CAFI", "arc", 20, 41.9, [0, 0, 0], {
      subs: [["SQD-QO120DF", "upgrade", FOR_ARC]],
      replaces: [["Square D", "QO120AFI"]],
    }],
    ["QO120GFI", "ground", 20, 47.6, [7, 3, 2], {
      subs: [["SQD-QO120DF", "upgrade", FOR_GROUND]],
    }],
    ["QO120DF", "dual", 20, 46.75, [16, 5, 4]],
  ]),
  tandem(QO, "QOT2020", 17.4, [9, 4, 0]),

  ...standard(HOM, [
    ["HOM115", 1, 15, 4.18, [240, 131, 66]],
    ["HOM120", 1, 20, 4.22, [263, 118, 71]],
    ["HOM130", 1, 30, 4.9, [22, 13, 6]],
    ["HOM215", 2, 15, 8.79, [14, 8, 0]],
    ["HOM220", 2, 20, 8.83, [52, 27, 16]],
    ["HOM230", 2, 30, 8.94, [61, 24, 18]],
    ["HOM240", 2, 40, 9.21, [27, 17, 8]],
    ["HOM250", 2, 50, 9.46, [33, 21, 11]],
    ["HOM260", 2, 60, 9.98, [18, 7, 5]],
    ["HOM2100", 2, 100, 33.7, [5, 3, 1]],
    ["HOM2125", 2, 125, 41.15, [0, 0, 0]],
  ]),
  ...special(HOM, [
    ["HOM115CAFI", "arc", 15, 35.2, [19, 12, 6], { replaces: [["Square D", "HOM115AFI"]] }],
    ["HOM120CAFI", "arc", 20, 35.85, [23, 8, 5], {
      subs: [["SQD-HOM120DF", "upgrade", FOR_ARC]],
      replaces: [["Square D", "HOM120AFI"]],
    }],
    ["HOM120GFI", "ground", 20, 42.3, [0, 0, 0], {
      subs: [["SQD-HOM120DF", "upgrade", FOR_GROUND]],
    }],
    ["HOM120DF", "dual", 20, 39.6, [21, 10, 3]],
  ]),
  tandem(HOM, "HOMT2020", 10.85, [28, 16, 9]),

  ...standard(BR, [
    ["BR115", 1, 15, 3.92, [156, 71, 58]],
    ["BR120", 1, 20, 3.97, [173, 84, 62]],
    ["BR130", 1, 30, 4.65, [18, 9, 7]],
    ["BR215", 2, 15, 8.22, [11, 5, 4]],
    ["BR220", 2, 20, 8.31, [36, 14, 17]],
    ["BR230", 2, 30, 8.4, [41, 18, 23]],
    ["BR240", 2, 40, 8.77, [21, 8, 9]],
    ["BR250", 2, 50, 9.05, [24, 13, 10]],
    ["BR260", 2, 60, 9.62, [13, 6, 8]],
    ["BR2100", 2, 100, 32.4, [3, 0, 2]],
    ["BR330", 3, 30, 44.9, [0, 0, 0]],
  ]),
  ...special(BR, [
    ["BRP120AF", "arc", 20, 36.4, [12, 6, 9], {
      subs: [["ETN-BRP120DF", "upgrade", FOR_ARC]],
    }],
    ["BRP120DF", "dual", 20, 40.25, [8, 3, 5]],
  ]),
  tandem(BR, "BR2020", 10.6, [17, 7, 11]),

  ...standard(CH, [
    ["CH115", 1, 15, 6.38, [37, 52, 6]],
    ["CH120", 1, 20, 6.44, [42, 63, 8]],
    ["CH130", 1, 30, 7.52, [4, 7, 0]],
    ["CH220", 2, 20, 12.48, [9, 16, 2]],
    ["CH230", 2, 30, 12.6, [12, 19, 3]],
    ["CH240", 2, 40, 13.15, [5, 8, 1]],
    ["CH250", 2, 50, 13.44, [6, 11, 0]],
    ["CH260", 2, 60, 14.02, [3, 5, 0]],
  ]),

  ...standard(QP, [
    ["Q115", 1, 15, 4.26, [93, 42, 81], murray("Q115")],
    ["Q120", 1, 20, 4.31, [104, 39, 97], murray("Q120")],
    ["Q220", 2, 20, 8.64, [15, 6, 22], murray("Q220")],
    ["Q230", 2, 30, 8.75, [18, 9, 27], murray("Q230")],
    ["Q240", 2, 40, 9.08, [8, 4, 13], murray("Q240")],
    ["Q250", 2, 50, 9.37, [7, 5, 16], murray("Q250")],
    ["Q260", 2, 60, 9.9, [5, 0, 7], murray("Q260")],
    ["Q2100", 2, 100, 33.8, [0, 0, 0], murray("Q2100")],
  ]),
  ...special(QP, [
    ["QA120AFCN", "arc", 20, 37.15, [4, 2, 9], {
      subs: [["SIE-Q120DFN", "upgrade", FOR_ARC]],
    }],
    ["Q120DFN", "dual", 20, 41.8, [3, 0, 6]],
  ]),
  tandem(QP, "Q2020", 11.3, [6, 3, 14], murray("Q2020")),

  ...standard(QLINE, [
    ["THQL1115", 1, 15, 4.35, [29, 47, 5]],
    ["THQL1120", 1, 20, 4.4, [34, 58, 7]],
    ["THQL2120", 2, 20, 9.02, [6, 11, 0]],
    ["THQL2130", 2, 30, 9.12, [8, 13, 2]],
    ["THQL2150", 2, 50, 9.71, [3, 6, 0]],
  ]),
];
