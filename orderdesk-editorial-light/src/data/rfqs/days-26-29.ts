import type { Rfq } from "@/lib/types";
import { line } from "./answer";

export const DAYS_26_29: Rfq[] = [
  {
    id: "RFQ-2010", channel: "email", from: { name: "Gary Lindqvist", email: "gary@pellwoodelectric.example" },
    customerId: "C-1071", owner: "renee", subject: "price check", daysAgo: 26, time: "12:33",
    body: `Renee, crosstown is at 4.55 on hom120 and they have 12/2 romex for 91 a roll. I need 40 breakers and 12 rolls. Can you get there or close?

Also 3 HOM2125 if you have them

Gary
Pellwood Electric`,
    quoted: {
      afterMinutes: 71, handlingSeconds: 290, by: "renee", outcome: "lost", outcomeAfterDays: 0,
      lostReason: "Price. He took the whole list across town.",
    },
    asks: [
      {
        text: "4.55 on hom120",
        price: 4.55,
        reason: "He has the other counter's price on his phone. Forty breakers and twelve rolls if we get there.",
        by: "renee",
        answer: { approved: false, by: "dale", note: "That is 7 points. Hold 5.49 and tell him we have all forty on the shelf." },
      },
    ],
    expected: {
      rush: false,
      lines: [
        line("4.55 on hom120", "SQD-HOM120", 40, { requestedPrice: 4.55, traits: ["below-floor"] }),
        line("12/2 romex for 91 a roll", "SWR-NMB-12-2-250", 12, { requestedPrice: 91, traits: ["below-cost", "slang"] }),
        line("3 HOM2125", "SQD-HOM2125", 3, { traits: ["short-stock"] }),
      ],
    },
  },
  {
    id: "RFQ-2009", channel: "pdf", from: { name: "Elaine Dvorak", email: "elaine@kpgrain.example" },
    customerId: "C-1158", owner: "renee", subject: "Purchase request 3264", daysAgo: 27, time: "09:27",
    attachment: {
      filename: "SCAN_3264.pdf",
      kind: "scan",
      cover: "Hi Renee, one more from the elevator. PO is at the bottom this time.\nElaine",
    },
    body: `KISHWAUKEE PRAIRIE GRAIN        PURCHASE REQUEST 3264
QTY  UNIT  PART NO.    DESCRIPTION
 4   EA    B68         V BELT, FAN
 2   EA    5VX9OO      V BELT, LEG DRIVE
 1   EA    H36IRB      DISCONNECT 3OA 6OOV OUTDOOR
 3   EA    FR5-R-2O    FUSE 2O AMP 6OO V
 12  EA    MRO11OID    SAFETY GLASSES
 1   BX    66518       GLOVES, BLACK, LARGE

P.O. 11842
REQUESTED BY: W. HAGEMANN     APPROVED: E. DVORAK`,
    quoted: { afterMinutes: 39, handlingSeconds: 195, by: "renee", outcome: "won", outcomeAfterDays: 0 },
    expected: {
      po: "11842",
      rush: false,
      lines: [
        line("4   EA    B68         V BELT, FAN", "GAT-B68", 4),
        line("2   EA    5VX9OO      V BELT, LEG DRIVE", "GAT-5VX900", 2, { traits: ["ocr"] }),
        line("1   EA    H36IRB      DISCONNECT 3OA 6OOV OUTDOOR", "SQD-H361RB", 1, { traits: ["ocr", "below-floor"] }),
        line("3   EA    FR5-R-2O    FUSE 2O AMP 6OO V", "BUS-FRS-R-20", 3, { traits: ["ocr"] }),
        line("12  EA    MRO11OID    SAFETY GLASSES", "RAD-MR0110ID", 12, { traits: ["ocr"] }),
        line("1   BX    66518       GLOVES, BLACK, LARGE", "SAS-66518", 1, { traits: ["uom"] }),
      ],
    },
  },
  {
    id: "RFQ-2008", channel: "email", from: { name: "Joyce Adair", email: "jadair@ferncliffsenior.example" },
    customerId: "C-1250", owner: "janelle", subject: "Monthly order", daysAgo: 28, time: "10:15",
    body: `Janelle,

Monthly order, please. One delivery, and please call before the truck leaves.

Filters 16x20x1 - 4 cases
Filters 20x20x1 - 6 cases
LED bulbs A19 60 watt soft white - 48
LED floods BR30 - 24
Nightlights with sensor - 12
9 volt batteries - 2 boxes

Joyce Adair
Director of Environmental Services
Ferncliff Senior Living
563-555-0183`,
    quoted: { afterMinutes: 34, handlingSeconds: 160, by: "janelle", outcome: "won", outcomeAfterDays: 1 },
    expected: {
      rush: false,
      lines: [
        line("Filters 16x20x1 - 4 cases", "FLA-PL8-16201", 4, { alsoAcceptable: ["FLA-PL13-16201"], traits: ["uom"] }),
        line("Filters 20x20x1 - 6 cases", "FLA-PL8-20201", 6, { alsoAcceptable: ["FLA-PL13-20201"], traits: ["uom"] }),
        line("LED bulbs A19 60 watt soft white - 48", "SAT-S11412", 48),
        line("LED floods BR30 - 24", "SAT-S9620", 24, { traits: ["slang"] }),
        line("Nightlights with sensor - 12", null, 12, { traits: ["not-carried"] }),
        line("9 volt batteries - 2 boxes", "ENR-EN22", 2, { traits: ["uom"] }),
      ],
    },
  },
  {
    id: "RFQ-2007", channel: "email", from: { name: "Deb Kessler", email: "deb@riverwardelectric.example" },
    customerId: "C-1211", owner: "janelle", subject: "Fwd: takeoff_v3.xlsx", daysAgo: 28, time: "08:41",
    body: `Janelle, copied out of the takeoff since you said the attachment wouldn't open. Footages are what we need, round up to whole rolls.

Qty	Unit	Item	Size / type
500	ft	NM-B	14/2
1000	ft	NM-B	12/2
250	ft	UF-B	12/2
200	ft	PVC conduit sch 40	3/4
12	ea	PVC male adapter	3/4
4	ea	PVC LB	3/4
30	ea	Siemens breaker	Q120
6	ea	Siemens breaker	Q230
2	ea	PVC junction box	4x4x2
24	ea	Steel handy box	4x2, 1-7/8 deep

Deb
Riverward Electric
563-555-0171`,
    quoted: { afterMinutes: 41, handlingSeconds: 220, by: "janelle", outcome: "won", outcomeAfterDays: 2 },
    expected: {
      rush: false,
      lines: [
        line("500	ft	NM-B	14/2", "SWR-NMB-14-2-250", 2, { traits: ["uom"] }),
        line("1000	ft	NM-B	12/2", "SWR-NMB-12-2-250", 4, { traits: ["uom"] }),
        line("250	ft	UF-B	12/2", "SWR-UFB-12-2-250", 1, { traits: ["uom"] }),
        line("200	ft	PVC conduit sch 40	3/4", "CTX-PVC40-075", 20, { traits: ["uom"] }),
        line("12	ea	PVC male adapter	3/4", "CAR-E943E", 12),
        line("4	ea	PVC LB	3/4", "CAR-E986E", 4),
        line("30	ea	Siemens breaker	Q120", "SIE-Q120", 30),
        line("6	ea	Siemens breaker	Q230", "SIE-Q230", 6),
        line("2	ea	PVC junction box	4x4x2", "CAR-E989NNJ", 2),
        line("24	ea	Steel handy box	4x2, 1-7/8 deep", "RAC-660", 24, { traits: ["short-stock"] }),
      ],
    },
  },
  {
    id: "RFQ-2006", channel: "pdf", from: { name: "Owen Tibbets", email: "otibbets@kettleridge.example" },
    customerId: "C-1088", owner: "tomas", subject: "Submittal 014 r1 - Capitol Hollow C and D", daysAgo: 29, time: "11:02",
    attachment: {
      filename: "Submittal_014_r1.pdf",
      kind: "digital",
      cover: "Tomas, need budget numbers for everything on here by the end of the day if you can. Nothing is released yet.\nOwen",
    },
    body: `KETTLERIDGE MECHANICAL
SUBMITTAL PACKAGE 014, REVISION 1
Project: Capitol Hollow Apartments, Buildings C and D

The products listed are the basis of design. "Or equal" products will be considered with data sheets.

Section        Product                                                       Qty
23 09 13       Thermostat, Wi-Fi, heat pump, Honeywell TH6320WF2003 or equal     16
23 81 26       Condensate pump, 20 ft lift, Little Giant VCMA-20ULS or equal     8
23 81 26       Overflow switch, auxiliary drain, Rectorseal SS2 or equal         16
23 23 00       Filter drier, 3/8 ODF, 16 cu in, Sporlan C-163-S or equal         16
23 23 00       Line set, 3/8 x 3/4, 50 ft                                        16
23 33 13.16    Fire damper, 12 x 12, UL 555, Greenheck FD-150 or equal           8
26 28 16.16    Disconnect, 60A, non-fused, pullout, 3R                           16
26 05 33.13    Whip, liquidtight, 3/4 in x 6 ft, 8 AWG                           16`,
    quoted: { afterMinutes: 163, handlingSeconds: 420, by: "tomas" },
    expected: {
      rush: false,
      lines: [
        line("23 09 13       Thermostat, Wi-Fi, heat pump, Honeywell TH6320WF2003 or equal     16", "HON-TH6320WF2003", 16),
        line("23 81 26       Condensate pump, 20 ft lift, Little Giant VCMA-20ULS or equal     8", "LGP-VCMA-20ULS", 8),
        line("23 81 26       Overflow switch, auxiliary drain, Rectorseal SS2 or equal         16", "REC-SS2", 16),
        line("23 23 00       Filter drier, 3/8 ODF, 16 cu in, Sporlan C-163-S or equal         16", "SPO-C-163-S", 16),
        line("23 23 00       Line set, 3/8 x 3/4, 50 ft                                        16", "MUE-LS-38-34-50", 16, { traits: ["short-stock"] }),
        line("23 33 13.16    Fire damper, 12 x 12, UL 555, Greenheck FD-150 or equal           8", null, 8, { traits: ["not-carried"] }),
        line("26 28 16.16    Disconnect, 60A, non-fused, pullout, 3R                           16", "ETN-DPU222R", 16),
        line("26 05 33.13    Whip, liquidtight, 3/4 in x 6 ft, 8 AWG                           16", "DIV-WHIP-075-6-8", 16),
      ],
    },
  },
];
