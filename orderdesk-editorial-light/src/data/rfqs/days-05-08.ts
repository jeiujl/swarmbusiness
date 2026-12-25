import type { Rfq } from "@/lib/types";
import { line } from "./answer";

/** Five to eight days ago, apart from the 38-line list in long-list.ts. */
export const DAYS_05_08: Rfq[] = [
  {
    id: "RFQ-2029", channel: "email", from: { name: "Priya Raman", email: "priya.raman@kettleridge.example" },
    customerId: "C-1088", owner: "tomas", subject: "Bluestem Run Ph 2 - HVAC rough material", daysAgo: 5, time: "13:36",
    body: `Tomas,

Pasting my takeoff straight out of the sheet, hope the columns survive. Twelve units in this phase. The line sets are the only thing I'm tight on.

Line	Qty	UM	Description	Budget
1	12	EA	Line set 3/8 x 7/8 x 50 ft	268.00
2	12	EA	Honeywell TH6320U2008 T6 Pro	
3	12	EA	60A pullout disconnect, fused, 3R	
4	24	EA	FRN-R-40 fuses	
5	12	EA	AC whip 3/4 x 6 ft	
6	12	EA	Condenser pad 36x36x3	
7	3	CYL	R-454B	
8	6	EA	Fire damper 12 x 12, Greenheck FD-150	

I need these on site in 10 days.

Priya Raman
Purchasing Manager
Kettleridge Mechanical
608-555-0141`,
    quoted: { afterMinutes: 74, handlingSeconds: 335, by: "tomas", outcome: "won", outcomeAfterDays: 2 },
    asks: [
      {
        text: "1	12	EA	Line set 3/8 x 7/8 x 50 ft	268.00",
        price: 268,
        reason: "Phase 3 is another 18 units and she gives us the stats and disconnects with it.",
        by: "tomas",
        answer: { approved: true, by: "dale" },
      },
    ],
    expected: {
      rush: false,
      needByDays: 10,
      lines: [
        line("1	12	EA	Line set 3/8 x 7/8 x 50 ft	268.00", "MUE-LS-38-78-50", 12, { requestedPrice: 268, traits: ["below-floor", "short-stock"] }),
        line("2	12	EA	Honeywell TH6320U2008 T6 Pro", "HON-TH6320U2008", 12),
        line("3	12	EA	60A pullout disconnect, fused, 3R", "ETN-DPF222R", 12),
        line("4	24	EA	FRN-R-40 fuses", "BUS-FRN-R-40", 24, { traits: ["short-stock"] }),
        line("5	12	EA	AC whip 3/4 x 6 ft", "DIV-WHIP-075-6-8", 12),
        line("6	12	EA	Condenser pad 36x36x3", "DIV-UC3636-3", 12),
        line("7	3	CYL	R-454B", "CHE-R454B-20", 3),
        line("8	6	EA	Fire damper 12 x 12, Greenheck FD-150", null, 6, {
          sourced: {
            mpn: "FD-150 12 x 12", brand: "Greenheck", description: "FIRE DAMPER 12 X 12 IN STATIC CURTAIN 1-1/2 HR UL 555",
            category: "hvac-parts", uom: "EA", vendor: "Tamblin Air Products", cost: 52.4, leadDays: 6,
          },
          traits: ["not-carried"],
        }),
      ],
    },
  },
  {
    id: "RFQ-2027", channel: "email", from: { name: "Angie Dorsey", email: "office@dorseymech.example" },
    customerId: "C-1042", owner: "renee", subject: "Fwd: Quote for Dorsey Mechanical", daysAgo: 6, time: "13:47",
    body: `Hi Renee! Mike wants this one again for the Auburn St job but he changed some of it. Please go by my list and not the old one at the bottom.

4   40 amp 2 pole contractors 24 volt
6   50/5 round capacitors
2   40/5 oval capacitors
1   condenser fan motor 1/3 hp 1075, the rescue kind is fine
2   rolls 18/5 wire
1   case 20x25x1 merv 8

He would like it the day after tomorrow if possible.

Angie
Dorsey Mechanical, office
815-555-0114

---------- Forwarded message ---------
From: Renee Kowalczyk <quotes@pecatonicasupply.example>
Subject: Quote for Dorsey Mechanical
To: Angie Dorsey <office@dorseymech.example>

Angie, here you go. Good for 30 days.

2   C240A     contactor 2P 40A 24V          17.60 ea
8   TRCFD455  capacitor 45/5 440V round     13.75 ea
1   1861      condenser fan motor 1/3 HP   105.48 ea
4   PL8-16251 filter 16x25x1, case          58.20 cs

Renee`,
    quoted: { afterMinutes: 33, handlingSeconds: 185, by: "renee", outcome: "won", outcomeAfterDays: 1 },
    expected: {
      rush: false,
      needByDays: 2,
      lines: [
        line("4   40 amp 2 pole contractors 24 volt", "PKD-C240A", 4, { traits: ["typo"] }),
        line("6   50/5 round capacitors", "PKD-TRCFD505", 6),
        line("2   40/5 oval capacitors", "PKD-TOCFD405", 2, { traits: ["short-stock"] }),
        line("1   condenser fan motor 1/3 hp 1075, the rescue kind is fine", "USM-5462", 1, { alsoAcceptable: ["USM-1861", "FAS-D7908"] }),
        line("2   rolls 18/5 wire", "SWR-TSTAT-18-5-250", 2, { traits: ["slang"] }),
        line("1   case 20x25x1 merv 8", "FLA-PL8-20251", 1, { traits: ["uom"] }),
      ],
    },
  },
  {
    id: "RFQ-2026", channel: "text", from: { name: "Kyle Amundson", email: "kyle@riverwardelectric.example" },
    customerId: "C-1211", owner: "janelle", subject: "Text: cancel the PVC", daysAgo: 6, time: "11:23",
    body: `Janelle cancel all the 2in pvc and the fittings from yesterday, inspector is making us go rigid on that run
still need the 4 disconnects 60a 3r non fused
and the 100a outdoor panel homeline
plus 3 homeline gfi breakers 20a to go in it
add 5 sticks 2in rigid
Kyle`,
    quoted: { afterMinutes: 52, handlingSeconds: 260, by: "janelle" },
    expected: {
      rush: false,
      lines: [
        line("4 disconnects 60a 3r non fused", "SQD-DU222RB", 4, { alsoAcceptable: ["ETN-DPU222R", "SQD-QO200TR"], traits: ["ambiguous", "short-stock"] }),
        line("the 100a outdoor panel homeline", "SQD-HOM612L100RB", 1, { traits: ["partial"] }),
        line("3 homeline gfi breakers 20a", "SQD-HOM120GFI", 3, { traits: ["short-stock"] }),
        line("5 sticks 2in rigid", "WHT-RMC-200", 5, { traits: ["slang", "short-stock"] }),
      ],
    },
  },
  {
    id: "RFQ-2025", channel: "pdf", from: { name: "Connie Tillery", email: "connie@tillerymachine.example" },
    customerId: "C-1141", owner: "renee", subject: "Bud's list", daysAgo: 7, time: "15:31",
    attachment: {
      filename: "tillery_shop_list.pdf",
      kind: "scan",
      cover: "Bud typed this up for the Bridgeport and the big lathe, and the printer is low on toner. PO number is on the bottom.\nThanks, Connie",
    },
    body: `TILLERY MACHINE WORKS
2751 Blackhawk Spur   Rockford

Renee - need for Bridgeport + big lathe

2    A48 belts
4    B68 belts, matched if you can
2    62O3 2RS bearing
I    63O8 2RS bearing
3    FRN-R-3O fuse
1    qt spindle oil
2    Brakleen
1    blue loctite

PO 7731     Bud`,
    quoted: { afterMinutes: 45, handlingSeconds: 230, by: "renee", outcome: "won", outcomeAfterDays: 0 },
    expected: {
      po: "7731",
      rush: false,
      lines: [
        line("2    A48 belts", "GAT-A48", 2),
        line("4    B68 belts, matched if you can", "GAT-B68", 4),
        line("2    62O3 2RS bearing", "SKF-6203-2RSH", 2, { traits: ["ocr", "partial"] }),
        line("I    63O8 2RS bearing", "SKF-6308-2RS1", 1, { traits: ["ocr", "partial"] }),
        line("3    FRN-R-3O fuse", "BUS-FRN-R-30", 3, { traits: ["ocr"] }),
        line("1    qt spindle oil", null, 1, { traits: ["not-carried"] }),
        line("2    Brakleen", "CRC-05089", 2, { traits: ["partial"] }),
        line("1    blue loctite", "LOC-24221", 1, { traits: ["slang"] }),
      ],
    },
  },
  {
    id: "RFQ-2024", channel: "email", from: { name: "Tony Marek", email: "tony@harrowgatecold.example" },
    customerId: "C-1274", owner: "renee", subject: "buying refrigerant", daysAgo: 7, time: "10:09",
    body: `Renee

Dock cooler 3 is low again. What do you need from me to sell me refrigerant? I don't have an EPA card, the guy who does our service does. Can he just email it over?

I am looking for
1 R-507, the 25 pound
1 Johnson A419ABC-1C
2 liquid line driers 3/8 sweat 16 cubic inch

Tony Marek
Harrowgate Cold Storage
815-555-0187`,
    quoted: {
      afterMinutes: 95, handlingSeconds: 310, by: "renee", outcome: "lost", outcomeAfterDays: 1,
      lostReason: "Bought elsewhere. His service company had the 507 on the truck and we were out at every branch.",
    },
    expected: {
      rush: false,
      lines: [
        line("1 R-507, the 25 pound", "NRI-R507-25", 1, { traits: ["short-stock"] }),
        line("1 Johnson A419ABC-1C", "JCI-A419ABC-1C", 1, { traits: ["short-stock"] }),
        line("2 liquid line driers 3/8 sweat 16 cubic inch", "SPO-C-163-S", 2, { alsoAcceptable: ["EME-EK-163S"] }),
      ],
    },
  },
  {
    id: "RFQ-2023", channel: "email", from: { name: "Javier Ruiz", email: "javier@blufflinemech.example" },
    customerId: "C-1103", owner: "janelle", subject: "material para Peosta", daysAgo: 8, time: "09:41",
    body: `Buenos dias Janelle,

Necesito esto para el trabajo en Peosta, si lo puede tener para mañana mejor

10 capacitores 45/5 redondos de 440
6 contactores 2 polos 30 amp bobina de 24
2 motores de condensador 1/3 hp 1075 rpm
1 tanque de 410a
5 cajas de filtros 20x25x1

Los contactores me los dejo en 13.25 la ultima vez, me los puede respetar?

gracias
Javier Ruiz
Bluffline Mechanical`,
    quoted: { afterMinutes: 29, handlingSeconds: 270, by: "janelle", outcome: "won", outcomeAfterDays: 0 },
    asks: [
      {
        text: "6 contactores 2 polos 30 amp bobina de 24",
        price: 13.25,
        reason: "I did let him have them at 13.25 last time, and he remembers. It is six contactors.",
        by: "janelle",
        answer: { approved: true, by: "dale", note: "This once. Quote 13.80 from here on." },
      },
    ],
    expected: {
      rush: false,
      needByDays: 1,
      lines: [
        line("10 capacitores 45/5 redondos de 440", "PKD-TRCFD455", 10, { traits: ["slang"] }),
        line("6 contactores 2 polos 30 amp bobina de 24", "PKD-C230A", 6, { requestedPrice: 13.25, traits: ["below-floor", "slang"] }),
        line("2 motores de condensador 1/3 hp 1075 rpm", "USM-1861", 2, { alsoAcceptable: ["USM-5462", "FAS-D7908"], traits: ["slang"] }),
        line("1 tanque de 410a", "NRI-R410A-25", 1, { traits: ["slang"] }),
        line("5 cajas de filtros 20x25x1", "FLA-PL8-20251", 5, { alsoAcceptable: ["FLA-PL13-20251"], traits: ["uom", "slang"] }),
      ],
    },
  },
  {
    id: "RFQ-2022", channel: "pdf", from: { name: "Stan Becker", email: "sbecker@pinehollowvillage.example" },
    customerId: "C-1267", owner: "renee", subject: "Request for quotes, street lighting", daysAgo: 8, time: "08:12",
    attachment: {
      filename: "PineHollow_PW_lighting.pdf",
      kind: "digital",
      cover: "Renee, the board meets next week so I need this back before then. Three vendors are getting the same sheet.\nStan",
    },
    body: `VILLAGE OF PINE HOLLOW
Public Works Department
15 Depot Street, Pine Hollow, IL 61088

REQUEST FOR QUOTES
Street lighting and garage supplies

A.  24 each    High pressure sodium lamp, 150 watt, S55, mogul base
B.  12 each    High pressure sodium lamp, 400 watt, S51, mogul base
C.  6 each     Photocontrol, 120 volt, stem mount
D.  10 each    LED wall pack with photocell, 4000K, bronze. Budget is $99.00 each
E.  2 cases    Pleated filter, 20 x 25 x 2, MERV 8

The Village is exempt from sales tax.
Quote each item separately. Awards may be split.
Payment is net 45 after board approval.
Questions: Stan Becker, 815-555-0197`,
    quoted: {
      afterMinutes: 126, handlingSeconds: 385, by: "renee", outcome: "lost", outcomeAfterDays: 5,
      lostReason: "Price. A catalog house was at 104 on the wall packs and the board took the whole list there.",
    },
    asks: [
      {
        text: "D.  10 each    LED wall pack with photocell, 4000K, bronze. Budget is $99.00 each",
        price: 99,
        reason: "It is what the board budgeted, and the lamps ride along with it.",
        by: "renee",
        answer: { approved: false, by: "dale", note: "Under 8 points on a fixture we sell every week. Offer the floor, 117.31." },
      },
    ],
    expected: {
      rush: false,
      lines: [
        line("24 each    High pressure sodium lamp, 150 watt, S55, mogul base", "SYL-LU150-55-ECO", 24, { traits: ["short-stock"] }),
        line("12 each    High pressure sodium lamp, 400 watt, S51, mogul base", "SYL-LU400-ECO", 12),
        line("6 each     Photocontrol, 120 volt, stem mount", "INT-K4121C", 6),
        line("D.  10 each    LED wall pack with photocell, 4000K, bronze. Budget is $99.00 each", "LIT-TWX1-LED-P2-40K-MVOLT-PE-DDBTXD", 10, { requestedPrice: 99, traits: ["below-floor"] }),
        line("2 cases    Pleated filter, 20 x 25 x 2, MERV 8", "FLA-PL8-20252", 2, { traits: ["uom"] }),
      ],
    },
  },
];
