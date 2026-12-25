import type { Rfq } from "@/lib/types";
import { line } from "./answer";

/** A tenant build-out straight from the estimating program: 38 lines, one of them twice. */
export const LONG_LIST: Rfq = {
  id: "RFQ-2028", channel: "pdf", from: { name: "Sam Brandvold", email: "sam.brandvold@halloranpike.example" },
  customerId: "C-1057", owner: "renee", subject: "Larkpoint Suite 210 material list", daysAgo: 5, time: "08:51",
  attachment: {
    filename: "2210-A_Larkpoint_material.pdf",
    kind: "digital",
    cover: "Renee, whole list for Larkpoint. Accubid spit it out in feet, you know what to do. No rush, we start in three weeks.\nSam",
  },
  body: `HALLORAN & PIKE ELECTRIC
MATERIAL LIST 2210-A
Job: Larkpoint Medical, Suite 210
Contact: Sam Brandvold, 815-555-0123
Deliver to: our shop, one drop

No.  Qty   Unit  Description
1    40    ea    Breaker QO120, 1P 20A
2    4     ea    Breaker QO220, 2P 20A
3    2     ea    Breaker QO230, 2P 30A
4    1     ea    Load center QO142M200PC, 200A main
5    2000  ft    THHN 12 stranded, black
6    2000  ft    THHN 12 stranded, white
7    1000  ft    THHN 12 stranded, green
8    1000  ft    THHN 12 stranded, red
9    2000  ft    MC cable 12/2
10   500   ft    MC cable 12/3
11   100   ea    MC connector, 3/8, snap in, 38AST
12   1200  ft    EMT, 3/4 in
13   600   ft    EMT, 1/2 in
14   100   ft    EMT, 2 in
15   150   ea    EMT coupling, set screw, 3/4 in
16   80    ea    EMT connector, set screw, 3/4 in
17   75    ea    EMT coupling, set screw, 1/2 in
18   40    ea    EMT connector, set screw, 1/2 in
19   10    ea    EMT coupling, set screw, 2 in
20   4     ea    EMT connector, set screw, 2 in
21   4     ea    EMT elbow, 90 deg, 2 in
22   200   ea    EMT strap, one hole, 3/4 in
23   120   ft    Strut, 1-5/8 x 13/16, slotted, galv
24   60    ea    Strut strap, 3/4 in EMT
25   100   ea    Box, 4 in square, 2-1/8 deep
26   70    ea    Mud ring, 4 in square, 1 device, 5/8 raised
27   20    ea    Mud ring, 4 in square, 2 device, 1/2 raised
28   40    ea    Cover, 4 in square, blank
29   60    ea    Receptacle, duplex, 20A, white, BR20-W
30   8     ea    Receptacle, GFCI, 20A, white, GFNT2-W
31   18    ea    Switch, 1 pole, 20A, white, 1221-2W
32   6     ea    Switch, 3 way, 20A, white, 1223-2W
33   4     ea    Occupancy sensor, wall switch, ODS10-IDW
34   60    ea    Wall plate, duplex, nylon, white
35   24    ea    Wall plate, toggle, nylon, white
36   500   ea    Wire connector, red, Ideal 30-076
37   22    ea    Flat panel, LED, 2x4, selectable
38   80    ea    EMT connector, set screw, 3/4 in`,
  quoted: { afterMinutes: 142, handlingSeconds: 610, by: "renee" },
  expected: {
    rush: false,
    lines: [
      line("1    40    ea    Breaker QO120, 1P 20A", "SQD-QO120", 40),
      line("2    4     ea    Breaker QO220, 2P 20A", "SQD-QO220", 4),
      line("3    2     ea    Breaker QO230, 2P 30A", "SQD-QO230", 2),
      line("4    1     ea    Load center QO142M200PC, 200A main", "SQD-QO142M200PC", 1),
      line("5    2000  ft    THHN 12 stranded, black", "SWR-THHN-12-STR-BLK-500", 4, { traits: ["uom"] }),
      line("6    2000  ft    THHN 12 stranded, white", "SWR-THHN-12-STR-WHT-500", 4, { traits: ["uom"] }),
      line("7    1000  ft    THHN 12 stranded, green", "SWR-THHN-12-STR-GRN-500", 2, { traits: ["uom"] }),
      line("8    1000  ft    THHN 12 stranded, red", "SWR-THHN-12-STR-RED-500", 2, { traits: ["uom"] }),
      line("9    2000  ft    MC cable 12/2", "SWR-MC-12-2-250", 8, { traits: ["uom"] }),
      line("10   500   ft    MC cable 12/3", "SWR-MC-12-3-250", 2, { traits: ["uom"] }),
      line("11   100   ea    MC connector, 3/8, snap in, 38AST", "ARL-38AST", 100),
      line("12   1200  ft    EMT, 3/4 in", "ALD-EMT-075", 120, { traits: ["uom"] }),
      line("13   600   ft    EMT, 1/2 in", "ALD-EMT-050", 60, { traits: ["uom"] }),
      line("14   100   ft    EMT, 2 in", "ALD-EMT-200", 10, { traits: ["uom"] }),
      line("15   150   ea    EMT coupling, set screw, 3/4 in", "RAC-2023", 150),
      line("16   80    ea    EMT connector, set screw, 3/4 in", "RAC-2123", 80),
      line("17   75    ea    EMT coupling, set screw, 1/2 in", "RAC-2022", 75),
      line("18   40    ea    EMT connector, set screw, 1/2 in", "RAC-2122", 40),
      line("19   10    ea    EMT coupling, set screw, 2 in", "RAC-2028", 10),
      line("20   4     ea    EMT connector, set screw, 2 in", "RAC-2128", 4),
      line("21   4     ea    EMT elbow, 90 deg, 2 in", "ALD-EL90-EMT-200", 4),
      line("22   200   ea    EMT strap, one hole, 3/4 in", "MIN-STR1H-075", 2, { traits: ["uom"] }),
      line("23   120   ft    Strut, 1-5/8 x 13/16, slotted, galv", "BLI-B54SH-120GLV", 12, { traits: ["uom"] }),
      line("24   60    ea    Strut strap, 3/4 in EMT", "DOT-STS-075-EMT", 60),
      line("25   100   ea    Box, 4 in square, 2-1/8 deep", "RAC-232", 100),
      line("26   70    ea    Mud ring, 4 in square, 1 device, 5/8 raised", "RAC-768", 70),
      line("27   20    ea    Mud ring, 4 in square, 2 device, 1/2 raised", "RAC-778", 20),
      line("28   40    ea    Cover, 4 in square, blank", "RAC-752", 40),
      line("29   60    ea    Receptacle, duplex, 20A, white, BR20-W", "LEV-BR20-W", 60),
      line("30   8     ea    Receptacle, GFCI, 20A, white, GFNT2-W", "LEV-GFNT2-W", 8),
      line("31   18    ea    Switch, 1 pole, 20A, white, 1221-2W", "LEV-1221-2W", 18),
      line("32   6     ea    Switch, 3 way, 20A, white, 1223-2W", "LEV-1223-2W", 6),
      line("33   4     ea    Occupancy sensor, wall switch, ODS10-IDW", "LEV-ODS10-IDW", 4),
      line("34   60    ea    Wall plate, duplex, nylon, white", "LEV-80703-W", 60),
      line("35   24    ea    Wall plate, toggle, nylon, white", "LEV-80701-W", 24),
      line("36   500   ea    Wire connector, red, Ideal 30-076", "IDL-30-076", 5, { traits: ["uom"] }),
      line("37   22    ea    Flat panel, LED, 2x4, selectable", "LIT-CPANL-2X4-ALO6-SWW7-M2", 22),
      line("38   80    ea    EMT connector, set screw, 3/4 in", "RAC-2123", 80),
    ],
  },
};
