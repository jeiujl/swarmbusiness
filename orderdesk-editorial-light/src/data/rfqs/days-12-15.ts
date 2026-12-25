import type { Rfq } from "@/lib/types";
import { line } from "./answer";

export const DAYS_12_15: Rfq[] = [
  {
    id: "RFQ-2021", channel: "email", from: { name: "Jenna Stahl", email: "jstahl@pellworthelectric.example" },
    customerId: "C-1063", owner: "tomas", subject: "Nakoma duplex rough in", daysAgo: 12, time: "10:47",
    body: `Tomas,

Rough in list for the Nakoma duplex:

15 rolls 12/2 NM-B
6 rolls 14/2 NM-B
120 single gang nail on boxes, 20 cu in
20 two gang nail on boxes
10 QO120CAFI
4 QO120DF
1 QO 42 space 200A panel, plug on neutral

Sorry, just got off the phone with Kurt. Make the 12/2 ten rolls, not 15. And take the panel off, the homeowner already bought one online (don't ask).

Can you get it on the truck in 2 days?

Jenna Stahl
Pellworth Electric
608-555-0132`,
    quoted: { afterMinutes: 48, handlingSeconds: 205, by: "tomas", outcome: "won", outcomeAfterDays: 0 },
    expected: {
      rush: false,
      needByDays: 2,
      lines: [
        line("15 rolls 12/2 NM-B", "SWR-NMB-12-2-250", 10),
        line("6 rolls 14/2 NM-B", "SWR-NMB-14-2-250", 6),
        line("120 single gang nail on boxes, 20 cu in", "CAR-B120A", 120),
        line("20 two gang nail on boxes", "CAR-B232A", 20),
        line("10 QO120CAFI", "SQD-QO120CAFI", 10, { traits: ["short-stock"] }),
        line("4 QO120DF", "SQD-QO120DF", 4),
      ],
    },
  },
  {
    id: "RFQ-2020", channel: "text", from: { name: "Marcus Hill", email: "marcus@corbinlane.example" },
    customerId: "C-1165", owner: "tomas", subject: "Text: the big filters", daysAgo: 13, time: "11:05",
    body: `Hey Tomas its Marcus w Corbin Lane
need a 30 amp disconnect for the ac at 1412
2 cases of the big filters
a ignitor for the furnace in bldg C, universal is ok
and smoke alarms like 6
i can swing by after lunch`,
    quoted: { afterMinutes: 66, handlingSeconds: 340, by: "tomas", outcome: "won", outcomeAfterDays: 0 },
    expected: {
      rush: false,
      lines: [
        line("a 30 amp disconnect for the ac at 1412", "ETN-DPF221R", 1, { alsoAcceptable: ["SQD-DU221RB", "SQD-D221NRB", "SQD-D221N"], traits: ["ambiguous"] }),
        line("2 cases of the big filters", null, 2, { alsoAcceptable: ["FLA-PL8-20251", "FLA-PL8-20201", "FLA-PL8-24241", "FLA-PL8-20252", "FLA-PL8-24242"], traits: ["ambiguous", "uom"] }),
        line("a ignitor for the furnace in bldg C, universal is ok", "WRO-21D64-2", 1, { traits: ["slang"] }),
        line("smoke alarms like 6", "BRK-9120B", 6, { alsoAcceptable: ["BRK-SC9120B"], traits: ["slang"] }),
      ],
    },
  },
  {
    id: "RFQ-2019", channel: "pdf", from: { name: "Teresa Lindholm", email: "tlindholm@yaharavalleymed.example" },
    customerId: "C-1126", owner: "tomas", subject: "PO 4500118362 for pricing confirmation", daysAgo: 13, time: "08:26",
    attachment: {
      filename: "PO_4500118362.pdf",
      kind: "digital",
      cover: "Tomas,\nPO attached. Please confirm the prices before you ship. I need the MERV 13 at 124 to stay inside the quarter.\nTeresa Lindholm",
    },
    body: `YAHARA VALLEY MEDICAL CENTER
Plant Operations, 2600 Lakeland Crossing, Monona, WI 53716

PURCHASE ORDER 4500118362

Vendor: Pecatonica Supply Co., Madison
Buyer: Teresa Lindholm, 608-555-0151
Ship to: Dock B, 7 AM to 2 PM
The PO number must appear on the packing slip and the invoice.

Ln  Description                                          Qty  UM   Unit price
1   Filter, pleated, MERV 13, 24 x 24 x 2, 12 per case   14   CS   124.00
2   Filter, pleated, MERV 13, 20 x 20 x 2, 12 per case   8    CS   112.50
3   Filter, pleated, MERV 8, 12 x 24 x 2, 12 per case    10   CS   64.00
4   Fuse, class J, 30A, LPJ-30SP                         12   EA
5   Tape, vinyl, 3/4 in x 66 ft, Super 33+               20   RL`,
    quoted: { afterMinutes: 57, handlingSeconds: 280, by: "tomas", outcome: "won", outcomeAfterDays: 0 },
    asks: [
      {
        text: "1   Filter, pleated, MERV 13, 24 x 24 x 2, 12 per case   14   CS   124.00",
        price: 124,
        reason: "Quarterly filter change, and she commits to the next three with it.",
        by: "tomas",
        answer: { approved: true, by: "dale", note: "Fine for the four quarters. Put it on the account." },
      },
    ],
    expected: {
      po: "4500118362",
      rush: false,
      lines: [
        line("1   Filter, pleated, MERV 13, 24 x 24 x 2, 12 per case   14   CS   124.00", "FLA-PL13-24242", 14, { requestedPrice: 124, traits: ["below-floor", "uom"] }),
        line("2   Filter, pleated, MERV 13, 20 x 20 x 2, 12 per case   8    CS   112.50", "FLA-PL13-20202", 8, { requestedPrice: 112.5, traits: ["uom"] }),
        line("3   Filter, pleated, MERV 8, 12 x 24 x 2, 12 per case    10   CS   64.00", "FLA-PL8-12242", 10, { requestedPrice: 64, traits: ["uom"] }),
        line("4   Fuse, class J, 30A, LPJ-30SP                         12   EA", "BUS-LPJ-30SP", 12),
        line("5   Tape, vinyl, 3/4 in x 66 ft, Super 33+               20   RL", "MMM-33SUPER-3-4X66FT", 20),
      ],
    },
  },
  {
    id: "RFQ-2018", channel: "email", from: { name: "Kip Vandermoor", email: "kip@vandermoorelectric.example" },
    customerId: "C-1243", owner: "renee", subject: "BR330", daysAgo: 14, time: "15:04",
    body: `renee whats a BR330 run me and how long to get it

kip`,
    quoted: {
      afterMinutes: 31, handlingSeconds: 95, by: "renee", outcome: "lost", outcomeAfterDays: 4,
      lostReason: "Job cancelled. The owner decided to sell the building.",
    },
    expected: {
      rush: false,
      lines: [line("a BR330", "ETN-BR330", 1, { traits: ["short-stock"] })],
    },
  },
  {
    id: "RFQ-2017", channel: "pdf", from: { name: "Jodi Krause", email: "jodi@haldendairy.example" },
    customerId: "C-1228", owner: "tomas", subject: "Fax order", daysAgo: 14, time: "08:38",
    attachment: {
      filename: "halden_fax_order.pdf",
      kind: "scan",
      cover: "Tomas, your fax was busy every time I tried, so I scanned it instead. Arne needs the overload the most.\nJodi",
    },
    body: `HALDEN DAIRY SYSTEMS          MONROE, WISCONSIN
FAX ORDER TO: PECATONICA SUPPLY, MADISON

QTY    ITEM
3      9OI3FSG2J24  PRESSURE SWITCH 4O-6O
1      LCID12G7     CONTACTOR I2OV COIL
1      LRDI2        OVERLOAD 5.5 TO 8 AMP
4      A42          BELT
2      62O4 2RS     BEARING
5O FT  3/4          SEALTITE
6      3/4          SEALTITE CONNECTOR STRAIGHT

SHIP GROUND               JODI K.`,
    quoted: { afterMinutes: 53, handlingSeconds: 295, by: "tomas", outcome: "won", outcomeAfterDays: 1 },
    expected: {
      rush: false,
      lines: [
        line("3      9OI3FSG2J24  PRESSURE SWITCH 4O-6O", "SQD-9013FSG2J24", 3, { traits: ["ocr"] }),
        line("1      LCID12G7     CONTACTOR I2OV COIL", "SCH-LC1D12G7", 1, { traits: ["ocr"] }),
        line("1      LRDI2        OVERLOAD 5.5 TO 8 AMP", "SCH-LRD12", 1, { traits: ["ocr", "short-stock"] }),
        line("4      A42          BELT", "GAT-A42", 4),
        line("2      62O4 2RS     BEARING", "SKF-6204-2RSH", 2, { traits: ["ocr", "partial"] }),
        line("5O FT  3/4          SEALTITE", "ELF-LFMC-075-100", 1, { traits: ["ocr", "uom", "slang"] }),
        line("6      3/4          SEALTITE CONNECTOR STRAIGHT", "ARL-LT75", 6, { traits: ["slang"] }),
      ],
    },
  },
  {
    id: "RFQ-2016", channel: "email", from: { name: "Beth Rasmussen", email: "brasmussen@caldermill.example" },
    customerId: "C-1298", owner: "tomas", subject: "Both shifts", daysAgo: 15, time: "07:09",
    body: `Hi Tomas, this is both shifts' lists stuck together. I did not add anything up.

1ST SHIFT
4 SKF 6204-2RSH
2 Gates A48
6 packs sawzall blades 48-00-5184
1 box AA batteries

2ND SHIFT
2 SKF 6206-2Z
2 Gates A48
10 LPJ-30SP
1 HBL2711 plug
12 safety glasses, clear

Thank you!
Beth Rasmussen
Calder Mill Packaging, 608-555-0187`,
    quoted: { afterMinutes: 24, handlingSeconds: 175, by: "tomas", outcome: "won", outcomeAfterDays: 0 },
    expected: {
      rush: false,
      lines: [
        line("4 SKF 6204-2RSH", "SKF-6204-2RSH", 4),
        line("2 Gates A48", "GAT-A48", 2),
        line("6 packs sawzall blades 48-00-5184", "MIL-48-00-5184", 6, { traits: ["uom"] }),
        line("1 box AA batteries", "ENR-EN91", 1, { traits: ["uom"] }),
        line("2 SKF 6206-2Z", "SKF-6206-2Z", 2, { traits: ["short-stock"] }),
        line("2 Gates A48", "GAT-A48", 2),
        line("10 LPJ-30SP", "BUS-LPJ-30SP", 10),
        line("1 HBL2711 plug", "HUB-HBL2711", 1),
        line("12 safety glasses, clear", "RAD-MR0110ID", 12),
      ],
    },
  },
];
