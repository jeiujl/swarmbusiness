import type { Rfq } from "@/lib/types";
import { line } from "./answer";

/** The five requests offered on an empty workbench. All of them came in today. */
export const SAMPLES: Rfq[] = [
  {
    id: "RFQ-2041", channel: "email", from: { name: "Mike Dorsey", email: "mike@dorseymech.example" },
    customerId: "C-1042", owner: "renee", subject: "truck stock", daysAgo: 0, time: "07:42",
    body: `mornin Renee, need to restock the truck
couple hom230 brakers
half doz 30a 2 pole contactors 24v coil
45/5 round caps 440v, 8 of em
4 th4110 tstats
3 rolls 18/5 thermostat wire
6 ac wips 1/2in x 6ft
case of 16x25x1 merv 8
2 rolls foil tape

thx
Mike
Dorsey Mechanical 815-555-0113

Sent from my iPhone`,
    sample: {
      order: 1,
      title: "Typed on a phone",
      shows: "Misspelled words, half part numbers and counts like \"half doz\".",
    },
    expected: {
      rush: false,
      lines: [
        line("couple hom230 brakers", "SQD-HOM230", 2, { traits: ["typo", "slang"] }),
        line("half doz 30a 2 pole contactors 24v coil", "PKD-C230A", 6, { traits: ["slang"] }),
        line("45/5 round caps 440v, 8 of em", "PKD-TRCFD455", 8, { traits: ["slang"] }),
        line("4 th4110 tstats", "HON-TH4110U2005", 4, { traits: ["partial"] }),
        line("3 rolls 18/5 thermostat wire", "SWR-TSTAT-18-5-250", 3),
        line("6 ac wips 1/2in x 6ft", "DIV-WHIP-050-6-10", 6, { traits: ["typo", "slang"] }),
        line("case of 16x25x1 merv 8", "FLA-PL8-16251", 1, { traits: ["uom"] }),
        line("2 rolls foil tape", "NSH-324A-2.5X60", 2, { traits: ["slang"] }),
      ],
    },
  },
  {
    id: "RFQ-2043", channel: "pdf", from: { name: "Elaine Dvorak", email: "elaine@kpgrain.example" },
    customerId: "C-1158", owner: "renee", subject: "Purchase request 3318", daysAgo: 0, time: "08:06",
    attachment: {
      filename: "SCAN_3318.pdf",
      kind: "scan",
      cover: "Renee, the office scanner is acting up again but I think you can make it out. Prices please and I will cut the PO.\nElaine",
    },
    body: `KISHWAUKEE PRAIRIE GRAIN        PURCHASE REQUEST 3318
QTY  UNIT  PART NO.    DESCRIPTION
 6   EA    Q0120       BREAKER 1 POLE 2O AMP
 2   EA    Q0230       BREAKER 2 POLE 3O AMP
 6   EA    FR5-R-60    FUSE 6O AMP 6OO V
 3   EA    LPJ-3O5P    FUSE CLASS J 3O AMP
 4   EA    62O5-2R5    BEARING, SEALED
 2   EA    UCP2O7-23   PILLOW BLOCK I-7/16 BORE
 75  FT    5OOW I2/3   CORD, BLACK

FOR: DRYER LEG AND BOOT, NORTH ELEVATOR
REQUESTED BY: W. HAGEMANN     APPROVED: E. DVORAK`,
    sample: {
      order: 2,
      title: "Scanned purchase request",
      shows: "A bad scan that mixes up 0 and O, 1 and I, 5 and S.",
    },
    expected: {
      rush: false,
      lines: [
        line("6   EA    Q0120       BREAKER 1 POLE 2O AMP", "SQD-QO120", 6, { traits: ["ocr"] }),
        line("2   EA    Q0230       BREAKER 2 POLE 3O AMP", "SQD-QO230", 2, { traits: ["ocr"] }),
        line("6   EA    FR5-R-60    FUSE 6O AMP 6OO V", "BUS-FRS-R-60", 6, { traits: ["ocr"] }),
        line("3   EA    LPJ-3O5P    FUSE CLASS J 3O AMP", "BUS-LPJ-30SP", 3, { traits: ["ocr"] }),
        line("4   EA    62O5-2R5    BEARING, SEALED", "SKF-6205-2RSH", 4, { traits: ["ocr", "partial"] }),
        line("2   EA    UCP2O7-23   PILLOW BLOCK I-7/16 BORE", "FYH-UCP207-23", 2, { traits: ["ocr"] }),
        line("75  FT    5OOW I2/3   CORD, BLACK", "SWR-SOOW-12-3", 75, { traits: ["ocr", "partial"] }),
      ],
    },
  },
  {
    id: "RFQ-2046", channel: "email", from: { name: "Phil Nakamura", email: "pnakamura@caldermill.example" },
    customerId: "C-1298", owner: "tomas", subject: "Storeroom refill", daysAgo: 0, time: "08:47",
    body: `Tomas, the storeroom count came up light. These numbers are off the old parts, please cross them to what you stock.
10 Littelfuse FLSR030
3 Eaton C25DND330T contactors
12 Littelfuse JTD030
4 Allen-Bradley 100-C09D10
6 NTN 6204LLU
5 Browning 4L500 belts
10 Hubbell HBL1221W switches

Phil Nakamura
Maintenance Planner, Calder Mill Packaging
608-555-0188`,
    sample: {
      order: 3,
      title: "Other makers' numbers",
      shows: "Seven competitor part numbers, and two of the matches are out at every branch.",
    },
    expected: {
      rush: false,
      lines: [
        line("10 Littelfuse FLSR030", "BUS-FRS-R-30", 10, { traits: ["cross-reference", "short-stock"] }),
        line("3 Eaton C25DND330T contactors", "PKD-C330A", 3, { traits: ["cross-reference", "short-stock"] }),
        line("12 Littelfuse JTD030", "BUS-LPJ-30SP", 12, { traits: ["cross-reference"] }),
        line("4 Allen-Bradley 100-C09D10", "SCH-LC1D09G7", 4, { traits: ["cross-reference"] }),
        line("6 NTN 6204LLU", "SKF-6204-2RSH", 6, { traits: ["cross-reference"] }),
        line("5 Browning 4L500 belts", "GAT-A48", 5, { traits: ["cross-reference"] }),
        line("10 Hubbell HBL1221W switches", "LEV-1221-2W", 10, { traits: ["cross-reference"] }),
      ],
    },
  },
  {
    id: "RFQ-2037", channel: "text", from: { name: "Dustin Hale", email: "dustin@blufflinemech.example" },
    customerId: "C-1103", owner: "janelle", subject: "Text: no heat, needs parts today", daysAgo: 0, time: "06:04",
    body: `its dustin w bluffline. no heat at a daycare, furnace down since 4
need today, i can pick up at Dubuque soon as you open
1 white rodgers 50a55-843 board
1 36j22-214 gas valve
1 760-401 flame sensor
2 pf42440 40va transformers
1 th4110 tstat
1 case 16x25x1 merv 8
call me 563-555-0163 if any of its not there`,
    sample: {
      order: 4,
      title: "No heat, 6 AM",
      shows: "Wanted today at Dubuque, and two of the parts sit at other branches.",
    },
    expected: {
      rush: true,
      needByDays: 0,
      lines: [
        line("1 white rodgers 50a55-843 board", "WRO-50A55-843", 1, { traits: ["short-stock"] }),
        line("1 36j22-214 gas valve", "WRO-36J22-214", 1, { traits: ["short-stock"] }),
        line("1 760-401 flame sensor", "WRO-760-401", 1),
        line("2 pf42440 40va transformers", "PKD-PF42440", 2),
        line("1 th4110 tstat", "HON-TH4110U2005", 1, { traits: ["partial"] }),
        line("1 case 16x25x1 merv 8", "FLA-PL8-16251", 1, { traits: ["uom"] }),
      ],
    },
  },
  {
    id: "RFQ-2049", channel: "email", from: { name: "Denise Okafor", email: "denise.okafor@halloranpike.example" },
    customerId: "C-1057", owner: "renee", subject: "Dental office build, need your pricing", daysAgo: 0, time: "09:28",
    body: `Renee, I need you at these numbers. They are what I carried in the bid.
24 HOM120 breakers @ 5.25
10 HOM120DF dual function @ 44.50
8 rolls 12/2 romex @ 99.00
6 reels #12 THHN stranded black @ 79.95
100 sticks 3/4 EMT @ 8.75
12 CPANL-2X4 flat panels @ 71.50
4 QO200TR disconnects
3 boxes 30-076 red wire nuts, same price as last time

I will cut the PO once I have your quote.

Denise Okafor
Purchasing, Halloran & Pike Electric
815-555-0121`,
    sample: {
      order: 5,
      title: "A buyer naming prices",
      shows: "Two prices sit under the floor, one is under cost, and one is seven months old.",
    },
    expected: {
      rush: false,
      lines: [
        line("24 HOM120 breakers @ 5.25", "SQD-HOM120", 24, { requestedPrice: 5.25 }),
        line("10 HOM120DF dual function @ 44.50", "SQD-HOM120DF", 10, { requestedPrice: 44.5, traits: ["below-floor"] }),
        line("8 rolls 12/2 romex @ 99.00", "SWR-NMB-12-2-250", 8, { requestedPrice: 99, traits: ["below-floor", "slang"] }),
        line("6 reels #12 THHN stranded black @ 79.95", "SWR-THHN-12-STR-BLK-500", 6, { requestedPrice: 79.95, traits: ["below-cost"] }),
        line("100 sticks 3/4 EMT @ 8.75", "ALD-EMT-075", 100, { requestedPrice: 8.75, traits: ["slang"] }),
        line("12 CPANL-2X4 flat panels @ 71.50", "LIT-CPANL-2X4-ALO6-SWW7-M2", 12, { requestedPrice: 71.5, traits: ["partial"] }),
        line("4 QO200TR disconnects", "SQD-QO200TR", 4, { traits: ["short-stock"] }),
        line("3 boxes 30-076 red wire nuts, same price as last time", "IDL-30-076", 3, { traits: ["below-floor"] }),
      ],
    },
  },
];
