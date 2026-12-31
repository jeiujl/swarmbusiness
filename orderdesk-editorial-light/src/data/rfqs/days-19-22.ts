import type { Rfq } from "@/lib/types";
import { line } from "./answer";

export const DAYS_19_22: Rfq[] = [
  {
    id: "RFQ-2015", channel: "email", from: { name: "Nate Abrams", email: "nate@ledgerocksigns.example" },
    customerId: "C-1172", owner: "tomas", subject: "pylon refurb, do you carry this", daysAgo: 19, time: "11:16",
    body: `Tomas,

Got a pylon sign refurb coming up. Do you carry any of this stuff

- 40 ft of 1.5 inch aluminum angle
- 120 LED sign modules 12 volt 6500K
- 2 LED drivers 60W 12V
- 1 roll 12 stranded black THHN
- 1 photocell 120V, the stem mount one
- 2 1/2 inch sealtite 90s

no worries if not on the first three, my sign supply house has them

Nate
Ledgerock Signs, Janesville`,
    quoted: {
      afterMinutes: 88, handlingSeconds: 245, by: "tomas", outcome: "lost", outcomeAfterDays: 1,
      lostReason: "Bought elsewhere. The sign supply house had all six lines on one truck.",
    },
    expected: {
      rush: false,
      lines: [
        line("40 ft of 1.5 inch aluminum angle", null, 40, { traits: ["not-carried"] }),
        line("120 LED sign modules 12 volt 6500K", null, 120, { traits: ["not-carried"] }),
        line("2 LED drivers 60W 12V", null, 2, { traits: ["not-carried"] }),
        line("1 roll 12 stranded black THHN", "SWR-THHN-12-STR-BLK-500", 1, { traits: ["uom"] }),
        line("1 photocell 120V, the stem mount one", "INT-K4121C", 1, { traits: ["slang"] }),
        line("2 1/2 inch sealtite 90s", "ARL-LT9050", 2, { traits: ["slang"] }),
      ],
    },
  },
  {
    id: "RFQ-2014", channel: "email", from: { name: "Luis Ocampo", email: "luis@northcutrefrig.example" },
    customerId: "C-1096", owner: "renee", subject: "walk in cooler at the truck stop", daysAgo: 20, time: "08:02",
    body: `Renee, here is what I figure for the walk in. All in feet and pieces, you turn it into coils and boxes

7/8 soft copper 150 ft
3/8 soft copper 100 ft
1-1/8 hard ACR 40 ft
one EK-163S drier
unistrut the deep slotted 40 ft
spring nuts for it 3/8, 60 pcs
tek screws #10 x 3/4, 250 pcs
zip ties 11 inch black, 100 pcs
stay silv 15, one tube

i know copper went up again, just send it over

Luis Ocampo
Northcut Refrigeration`,
    quoted: { afterMinutes: 36, handlingSeconds: 265, by: "renee", outcome: "won", outcomeAfterDays: 1 },
    expected: {
      rush: false,
      lines: [
        line("7/8 soft copper 150 ft", "MUE-ACR-78-50", 3, { traits: ["uom", "slang"] }),
        line("3/8 soft copper 100 ft", "MUE-ACR-38-50", 2, { traits: ["uom", "slang"] }),
        line("1-1/8 hard ACR 40 ft", "MUE-CTACR-118-20", 2, { traits: ["uom"] }),
        line("one EK-163S drier", "EME-EK-163S", 1, { traits: ["short-stock"] }),
        line("unistrut the deep slotted 40 ft", "BLI-B22SH-120GLV", 4, { traits: ["uom", "slang"] }),
        line("spring nuts for it 3/8, 60 pcs", "BLI-N228ZN", 60),
        line("tek screws #10 x 3/4, 250 pcs", "DOT-SDS-10-34", 3, { traits: ["uom", "slang"] }),
        line("zip ties 11 inch black, 100 pcs", "DOT-CT-11-50-BLK", 1, { traits: ["uom", "slang"] }),
        line("stay silv 15, one tube", "HAR-15620F1", 1),
      ],
    },
  },
  {
    id: "RFQ-2013", channel: "pdf", from: { name: "Simon Wexler", email: "simon@wexlercontrols.example" },
    customerId: "C-1236", owner: "tomas", subject: "BOM 1162 rev C, booster pumps", daysAgo: 21, time: "14:20",
    attachment: {
      filename: "BOM_1162_revC.pdf",
      kind: "digital",
      cover: "Tomas - inspector is coming to this one, so exactly what is on the sheet please. PO 4402-WC.\nSimon",
    },
    body: `WEXLER CONTROLS
BILL OF MATERIAL 1162, REVISION C
Duplex booster pump panel. Quantities are for 3 panels. We have the enclosures.

NO SUBSTITUTIONS. These parts are listed in our UL 508A file.

Ref    Manufacturer   Part number    Description                        Qty
CR1    IDEC           RH2B-UAC24V    Relay, DPDT, 24VAC                 12
CR1S   IDEC           SH2B-05        Socket, 8 blade, DIN rail          12
M1     Schneider      LC1D25G7       Contactor, 25A, 120V coil          6
OL1    Schneider      LRD21          Overload relay, 12-18A             6
FU1    Bussmann       LP-CC-30       Fuse, class CC, 30A                18
FU2    Bussmann       FNQ-R-5        Fuse, class CC, 5A, time delay     6
JB1    Hoffman        ASE12X12X4     Junction box, type 1, 12 x 12 x 4  3
W1     Southwire      THHN 14 BLK    Wire, 14 AWG stranded black, 500 ft reel   1

Purchase order 4402-WC`,
    quoted: { afterMinutes: 44, handlingSeconds: 255, by: "tomas", outcome: "won", outcomeAfterDays: 1 },
    expected: {
      po: "4402-WC",
      rush: false,
      noSubs: true,
      lines: [
        line("CR1    IDEC           RH2B-UAC24V    Relay, DPDT, 24VAC                 12", "IDC-RH2B-UAC24V", 12),
        line("CR1S   IDEC           SH2B-05        Socket, 8 blade, DIN rail          12", "IDC-SH2B-05", 12),
        line("M1     Schneider      LC1D25G7       Contactor, 25A, 120V coil          6", "SCH-LC1D25G7", 6),
        line("OL1    Schneider      LRD21          Overload relay, 12-18A             6", "SCH-LRD21", 6, { traits: ["short-stock"] }),
        line("FU1    Bussmann       LP-CC-30       Fuse, class CC, 30A                18", "BUS-LP-CC-30", 18, { traits: ["short-stock"] }),
        line("FU2    Bussmann       FNQ-R-5        Fuse, class CC, 5A, time delay     6", "BUS-FNQ-R-5", 6),
        line("JB1    Hoffman        ASE12X12X4     Junction box, type 1, 12 x 12 x 4  3", "HOF-ASE12X12X4", 3),
        line("W1     Southwire      THHN 14 BLK    Wire, 14 AWG stranded black, 500 ft reel   1", "SWR-THHN-14-STR-BLK-500", 1),
      ],
    },
  },
  {
    id: "RFQ-2012", channel: "text", from: { name: "Sam Brandvold", email: "sam.brandvold@halloranpike.example" },
    customerId: "C-1057", owner: "renee", subject: "Text: crew list for tomorrow", daysAgo: 21, time: "13:31",
    body: `Sam B: Renee its Sam at Halloran, heres the crew list for tomorrow
Dougie: 4 rolls 12/2 mc
Dougie: 50 mc connectors them snap in ones
Marty: 20 1900 boxes deep
Marty: 20 single gang mud rings 5/8
Dougie: 6 homeland 20s single pole
Marty: 2 homeline gfi breakers 20 amp
Sam B: 2 boxes red wirenuts and 2 boxes wagos the 3 port
Dougie: super 33, 10 rolls
Sam B: drop it at gate 4 by 7 if the truck can do it`,
    quoted: { afterMinutes: 18, handlingSeconds: 225, by: "renee", outcome: "won", outcomeAfterDays: 0 },
    expected: {
      rush: false,
      needByDays: 1,
      lines: [
        line("4 rolls 12/2 mc", "SWR-MC-12-2-250", 4, { traits: ["slang"] }),
        line("50 mc connectors them snap in ones", "ARL-38AST", 50, { traits: ["slang"] }),
        line("20 1900 boxes deep", "RAC-232", 20, { traits: ["slang"] }),
        line("20 single gang mud rings 5/8", "RAC-768", 20, { traits: ["slang"] }),
        line("6 homeland 20s single pole", "SQD-HOM120", 6, { traits: ["typo", "slang"] }),
        line("2 homeline gfi breakers 20 amp", "SQD-HOM120GFI", 2, { traits: ["short-stock"] }),
        line("2 boxes red wirenuts", "IDL-30-076", 2, { alsoAcceptable: ["IDL-30-452"], traits: ["uom", "slang"] }),
        line("2 boxes wagos the 3 port", "WAG-221-413", 2, { traits: ["uom", "slang"] }),
        line("super 33, 10 rolls", "MMM-33SUPER-3-4X66FT", 10, { traits: ["partial"] }),
      ],
    },
  },
  {
    id: "RFQ-2011", channel: "email", from: { name: "Dana Whitlock", email: "dana.whitlock@marchbankbuilders.example" },
    customerId: "C-1197", owner: "tomas", subject: "East side clinic - phase 1 and 2 pricing", daysAgo: 22, time: "13:20",
    body: `Hi Tomas,

For the east side clinic I'm going to need eight of the exit and emergency combo signs and ten two-head emergency lights in the first phase, along with about 1,000 feet of 12/2 MC and four hundred tapcons, the 3/16 by inch and a quarter hex head ones. Then a month or so later for phase two it's thirty six of the 2x2 flat panels, selectable please.

Could you break it out by phase? The owner's rep is a stickler, and I'm hoping to turn this in before I leave today.

Dana Whitlock
Project Manager, Marchbank Builders
608-555-0168`,
    quoted: {
      afterMinutes: 1210, handlingSeconds: 455, by: "tomas", outcome: "lost", outcomeAfterDays: 0,
      lostReason: "Too slow. We answered the next morning and she had placed it the night before.",
    },
    expected: {
      rush: false,
      lines: [
        line("eight of the exit and emergency combo signs", "LIT-ECRG-RD-M6", 8, { traits: ["slang"] }),
        line("ten two-head emergency lights", "LIT-ELM2L-UVOLT-LTP-M12", 10),
        line("about 1,000 feet of 12/2 MC", "SWR-MC-12-2-250", 4, { traits: ["uom"] }),
        line("four hundred tapcons, the 3/16 by inch and a quarter hex head ones", "TAP-HWH-316-114", 4, { traits: ["uom", "slang"] }),
        line("thirty six of the 2x2 flat panels, selectable please", "LIT-CPANL-2X2-ALO1-SWW7-M4", 36),
      ],
    },
  },
];
