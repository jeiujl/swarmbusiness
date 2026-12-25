import type { Rfq } from "@/lib/types";
import { line } from "./answer";

export const DAYS_33_43: Rfq[] = [
  {
    id: "RFQ-2005", channel: "email", from: { name: "Ron Castellano", email: "rcastellano@larkmoorfoods.example" },
    customerId: "C-1134", owner: "renee", subject: "LINE 2 DOWN", daysAgo: 33, time: "10:21",
    body: `Renee LINE 2 IS DOWN. gearbox motor cooked itself

1 Baldor EM3558T, 2 hp 1800 145T
3 LPJ-20SP
2 6206-2RS1

if you have the motor on the shelf I am sending a truck now. need it today. PO 88-40117

Ron Castellano
Maintenance Manager, Larkmoor Foods
815-555-0171`,
    quoted: { afterMinutes: 9, handlingSeconds: 80, by: "renee", outcome: "won", outcomeAfterDays: 0 },
    expected: {
      po: "88-40117",
      rush: true,
      needByDays: 0,
      lines: [
        line("1 Baldor EM3558T, 2 hp 1800 145T", "BAL-EM3558T", 1),
        line("3 LPJ-20SP", "BUS-LPJ-20SP", 3),
        line("2 6206-2RS1", "SKF-6206-2RS1", 2),
      ],
    },
  },
  {
    id: "RFQ-2004", channel: "text", from: { name: "Vern Tackett", email: "vern.tackett56@mailhaven.example" },
    customerId: "C-1180", owner: "janelle", subject: "Text: 35/5 cap", daysAgo: 34, time: "14:06",
    body: `JANELLE YOU GOT A 35/5 ROUND CAP ON THE SHELF. CAN BE THERE IN 20 MIN. VERN`,
    quoted: { afterMinutes: 4, handlingSeconds: 45, by: "janelle", outcome: "won", outcomeAfterDays: 0 },
    expected: {
      rush: false,
      lines: [line("A 35/5 ROUND CAP", "PKD-TRCFD355", 1, { traits: ["slang", "partial"] })],
    },
  },
  {
    id: "RFQ-2003", channel: "email", from: { name: "Greta Holm", email: "greta@plainloafbakery.example" },
    customerId: null, owner: "renee", subject: "part for our oven", daysAgo: 35, time: "13:12",
    body: `Hello,

I have a small bakery in town. The oven repair man says what we need is a 3 pole 30 amp contactor with a 24 volt coil and that you would have it. How much is one, and can I pay with a credit card? He also wrote down 2 fuses LPJ-20SP.

Sorry if I am not using the right words!

Greta Holm
Plain Loaf Bakery`,
    quoted: {
      afterMinutes: 58, handlingSeconds: 215, by: "renee", outcome: "lost", outcomeAfterDays: 1,
      lostReason: "Price. She found a contactor online for about half.",
    },
    expected: {
      rush: false,
      lines: [
        line("a 3 pole 30 amp contactor with a 24 volt coil", "PKD-C330A", 1, { traits: ["short-stock"] }),
        line("2 fuses LPJ-20SP", "BUS-LPJ-20SP", 2),
      ],
    },
  },
  {
    id: "RFQ-2002", channel: "pdf", from: { name: "Linda Faye Burke", email: "lburke@marrowcreekschools.example" },
    customerId: "C-1119", owner: "renee", subject: "Purchase Order 27-0386", daysAgo: 36, time: "10:33",
    attachment: {
      filename: "MCCS_PO_27-0386.pdf",
      kind: "digital",
      cover: "Attached is a purchase order from Marrow Creek Community Schools. Please reply with prices to acknowledge.\nLinda Faye Burke, Business Office",
    },
    body: `MARROW CREEK COMMUNITY SCHOOLS
PURCHASE ORDER 27-0386

Vendor: Pecatonica Supply Co., Rockford
Ship to: District warehouse, 300 Academy Street, Byron, IL 61010
Authorized by: Linda Faye Burke, Business Office

Line  Quantity  Unit  Catalog number   Description
1     20        EA    ICN-2P32-N       Ballast, electronic, 2 lamp T8
2     6         CS    FO32/841         Lamp, fluorescent, T8, 32W, 4100K, 30 per case
3     8         EA    TG511A1000       Thermostat guard, locking, clear
4     4         BX    EN91             Battery, AA, 24 per box
5     12        CS    PL8-16202        Filter, pleated, 16x20x2, 12 per case
6     2         BX    SDS-8-12         Screw, self drilling, #8 x 1/2, 100 per box

Tax exempt. Do not ship more than the quantities shown.
Inside delivery between 7:30 AM and 2:30 PM on school days.`,
    quoted: { afterMinutes: 47, handlingSeconds: 200, by: "renee", outcome: "won", outcomeAfterDays: 0 },
    expected: {
      po: "27-0386",
      rush: false,
      lines: [
        line("1     20        EA    ICN-2P32-N       Ballast, electronic, 2 lamp T8", "PHL-ICN-2P32-N", 20),
        line("2     6         CS    FO32/841         Lamp, fluorescent, T8, 32W, 4100K, 30 per case", "SYL-FO32-841-ECO", 6, { traits: ["partial", "uom", "below-floor"] }),
        line("3     8         EA    TG511A1000       Thermostat guard, locking, clear", "HON-TG511A1000", 8),
        line("4     4         BX    EN91             Battery, AA, 24 per box", "ENR-EN91", 4, { traits: ["uom"] }),
        line("5     12        CS    PL8-16202        Filter, pleated, 16x20x2, 12 per case", "FLA-PL8-16202", 12, { traits: ["uom"] }),
        line("6     2         BX    SDS-8-12         Screw, self drilling, #8 x 1/2, 100 per box", "DOT-SDS-8-12", 2, { traits: ["uom"] }),
      ],
    },
  },
  {
    id: "RFQ-2001", channel: "email", from: { name: "Rick Pike", email: "rick@hpelectric.example" },
    customerId: "C-1057", owner: "renee", subject: "Fwd: larkpoint 2nd floor", daysAgo: 40, time: "17:12",
    body: `Renee see below from Sam. I need to be at 121 on the MC or it goes across town, my normal on the rest is fine

Rick

Begin forwarded message:

From: Sam Brandvold <sam.brandvold@halloranpike.example>
To: Rick Pike <rick@hpelectric.example>
Subject: larkpoint 2nd floor

Rick I need

20 rolls 12/2 MC
300 mc connectors snap in
60 4 square boxes deep
60 single gang mud rings 5/8
4 rolls super 33

thx sam

> Renee Kowalczyk wrote:
> Rick, per our call:
> 10   12/2 MC 250 ft        129.50 rl
> 100  38AST connectors      1.04 ea
> Good for 30 days.`,
    quoted: { afterMinutes: 19, handlingSeconds: 255, by: "renee", outcome: "won", outcomeAfterDays: 1 },
    asks: [
      {
        text: "20 rolls 12/2 MC",
        price: 121,
        reason: "Twenty rolls in one drop, and the boxes and connectors go at his normal price.",
        by: "renee",
        answer: { approved: true, by: "dale", note: "Twenty at a time is worth it. Not under 121." },
      },
    ],
    expected: {
      rush: false,
      lines: [
        line("20 rolls 12/2 MC", "SWR-MC-12-2-250", 20, { requestedPrice: 121, traits: ["below-floor", "slang"] }),
        line("300 mc connectors snap in", "ARL-38AST", 300, { traits: ["slang"] }),
        line("60 4 square boxes deep", "RAC-232", 60, { traits: ["slang"] }),
        line("60 single gang mud rings 5/8", "RAC-768", 60, { traits: ["slang"] }),
        line("4 rolls super 33", "MMM-33SUPER-3-4X66FT", 4, { traits: ["partial"] }),
      ],
    },
  },
  {
    id: "RFQ-2000", channel: "text", from: { name: "Beto Salinas", email: "beto@northcutrefrig.example" },
    customerId: "C-1096", owner: "renee", subject: "Text: motores y capacitores", daysAgo: 41, time: "11:34",
    body: `Renee soy Beto de Northcut. me puede apartar 2 motores de abanico 1/4 hp 1075 de 208-230, 4 capacitores de 5 mfd ovalados y un galon de nu brite. paso hoy a las 2, gracias`,
    quoted: { afterMinutes: 12, handlingSeconds: 130, by: "renee", outcome: "won", outcomeAfterDays: 0 },
    expected: {
      rush: false,
      needByDays: 0,
      lines: [
        line("2 motores de abanico 1/4 hp 1075 de 208-230", "FAS-D7909", 2, { traits: ["slang"] }),
        line("4 capacitores de 5 mfd ovalados", "PKD-TOCF5", 4, { alsoAcceptable: ["PKD-TOC5"], traits: ["slang"] }),
        line("un galon de nu brite", "NUC-4291-08", 1, { traits: ["slang"] }),
      ],
    },
  },
  {
    id: "RFQ-1999", channel: "pdf", from: { name: "Shawna Beck", email: "shawna@corbinlane.example" },
    customerId: "C-1165", owner: "tomas", subject: "Fax from Corbin Lane", daysAgo: 42, time: "14:48",
    attachment: {
      filename: "fax_corbin_lane_bldg_D.pdf",
      kind: "scan",
      cover: "Hi Tomas! The fax never went through so I scanned the page, sorry it is so blurry.\nShawna",
    },
    body: `CORBIN LANE PROPERTIES
FAX TO: TOMAS AT PECATONICA             PAGE I OF I
UNIT TURNS, BUILDING D

4    GFNT2-W        GFCI OUTLET 2O AMP
1O   T532O-W        OUTLET 15 AMP WHITE
1O   8O7O3-W        COVER PLATES
2    SC912OB        SMOKE AND CO ALARM
1    THIII0D2OO9    THERMOSTAT
24   A19 LED BULB   6O WATT SOFT WHITE

CALL SHAWNA WITH THE TOTAL`,
    quoted: {
      afterMinutes: 62, handlingSeconds: 305, by: "tomas", outcome: "lost", outcomeAfterDays: 6,
      lostReason: "Job cancelled. Building D was sold and the new owner is doing his own turns.",
    },
    expected: {
      rush: false,
      lines: [
        line("4    GFNT2-W        GFCI OUTLET 2O AMP", "LEV-GFNT2-W", 4, { traits: ["ocr"] }),
        line("1O   T532O-W        OUTLET 15 AMP WHITE", "LEV-T5320-W", 10, { traits: ["ocr"] }),
        line("1O   8O7O3-W        COVER PLATES", "LEV-80703-W", 10, { traits: ["ocr"] }),
        line("2    SC912OB        SMOKE AND CO ALARM", "BRK-SC9120B", 2, { traits: ["ocr", "below-floor"] }),
        line("1    THIII0D2OO9    THERMOSTAT", "HON-TH1110D2009", 1, { traits: ["ocr"] }),
        line("24   A19 LED BULB   6O WATT SOFT WHITE", "SAT-LED-A19-9W-27K", 24, { traits: ["ocr"] }),
      ],
    },
  },
  {
    id: "RFQ-1998", channel: "pdf", from: { name: "Carla Nygaard", email: "carla@blufflinemech.example" },
    customerId: "C-1103", owner: "janelle", subject: "Van 3 restock", daysAgo: 43, time: "15:20",
    attachment: {
      filename: "Van3_restock.pdf",
      kind: "digital",
      cover: "Janelle, Van 3 counted this afternoon. Order column is what we want.\nCarla",
    },
    body: `BLUFFLINE MECHANICAL
TRUCK STOCK REORDER, VAN 3
Counted by: Dustin Hale
Ordered by: Carla Nygaard

Part number   Description                       On hand   Order
TRCFD455      Capacitor 45/5 440V round         1         8
TRCFD355      Capacitor 35/5 440V round         0         6
TOCF5         Capacitor 5 MFD 440V oval         2         6
C240A         Contactor 2P 40A 24V              1         4
21D64-2       Hot surface ignitor kit           0         3
Q340A1090     Thermocouple 36 in                3         0
SS2           Float switch, auxiliary drain     1         4
PL8-16201     Filter 16x20x1 MERV 8, case       0         2`,
    quoted: { afterMinutes: 26, handlingSeconds: 150, by: "janelle", outcome: "won", outcomeAfterDays: 0 },
    expected: {
      rush: false,
      lines: [
        line("TRCFD455      Capacitor 45/5 440V round         1         8", "PKD-TRCFD455", 8),
        line("TRCFD355      Capacitor 35/5 440V round         0         6", "PKD-TRCFD355", 6),
        line("TOCF5         Capacitor 5 MFD 440V oval         2         6", "PKD-TOCF5", 6),
        line("C240A         Contactor 2P 40A 24V              1         4", "PKD-C240A", 4),
        line("21D64-2       Hot surface ignitor kit           0         3", "WRO-21D64-2", 3),
        line("SS2           Float switch, auxiliary drain     1         4", "REC-SS2", 4),
        line("PL8-16201     Filter 16x20x1 MERV 8, case       0         2", "FLA-PL8-16201", 2, { traits: ["uom"] }),
      ],
    },
  },
];
