import type { Rfq } from "@/lib/types";
import { line } from "./answer";

export const YESTERDAY: Rfq[] = [
  {
    id: "RFQ-2035", channel: "pdf", from: { name: "Mei Tran", email: "mtran@larkmoorfoods.example" },
    customerId: "C-1134", owner: "renee", subject: "PR-20966 line 4 case packer spares", daysAgo: 1, time: "16:20",
    attachment: {
      filename: "PR-20966_Larkmoor.pdf",
      kind: "digital",
      cover: "Hi Renee, requisition attached for pricing. The PO number comes out of the system once Ron signs, probably tomorrow.\nMei",
    },
    body: `LARKMOOR FOODS, ROCHELLE PLANT
PURCHASE REQUISITION PR-20966
This is not a purchase order.

Requested by: Mei Tran, Maintenance Engineering
Equipment: Line 4 case packer

NO SUBSTITUTIONS. Listed parts only, they are on the plant's approved parts list.

Item  Manufacturer      Part number    Description                      Qty  UM
010   Schneider         LC1D18G7       Contactor, 18A, 120V coil        2    EA
020   Schneider         LRD21          Overload relay, 12-18A           2    EA
030   Bussmann          FRS-R-30       Fuse, 30A 600V, class RK5        10   EA
040   SKF               6206-2RS1      Bearing, sealed                  4    EA
050   Gates             BX68           Belt, cogged                     2    EA
060   Hubbell           HBL2621        Plug, twist lock, L6-30P         2    EA

Deliver to: Maintenance stores, dock 3`,
    expected: {
      rush: false,
      noSubs: true,
      lines: [
        line("010   Schneider         LC1D18G7       Contactor, 18A, 120V coil        2    EA", "SCH-LC1D18G7", 2),
        line("020   Schneider         LRD21          Overload relay, 12-18A           2    EA", "SCH-LRD21", 2),
        line("030   Bussmann          FRS-R-30       Fuse, 30A 600V, class RK5        10   EA", "BUS-FRS-R-30", 10, { traits: ["short-stock"] }),
        line("040   SKF               6206-2RS1      Bearing, sealed                  4    EA", "SKF-6206-2RS1", 4),
        line("050   Gates             BX68           Belt, cogged                     2    EA", "GAT-BX68", 2),
        line("060   Hubbell           HBL2621        Plug, twist lock, L6-30P         2    EA", "HUB-HBL2621", 2),
      ],
    },
  },
  {
    id: "RFQ-2034", channel: "text", from: { name: "Mike Dorsey", email: "mike@dorseymech.example" },
    customerId: "C-1042", owner: "renee", subject: "Text: same as last time", daysAgo: 1, time: "14:52",
    body: `Renee its Mike. same as last time but double the wire
and throw in 2 more 40/5 round caps`,
    expected: {
      rush: false,
      lines: [
        line("same as last time but double the wire", null, 1, { alsoAcceptable: ["SWR-TSTAT-18-5-250"], traits: ["ambiguous"] }),
        line("2 more 40/5 round caps", "PKD-TRCFD405", 2, { traits: ["slang", "partial"] }),
      ],
    },
  },
  {
    id: "RFQ-2033", channel: "email", from: { name: "Joyce Adair", email: "jadair@ferncliffsenior.example" },
    customerId: "C-1250", owner: "janelle", subject: "Yesterday's delivery", daysAgo: 1, time: "13:05",
    body: `Janelle,

I am not happy. Your driver came at 11:40, left two pallets on the sidewalk and was gone before I got downstairs. We had the dock booked for 9:00. One case of the 20x20x1 filters is crushed, and we are 3 cases short on the 16x20x1 that the packing slip says we got.

I do not want to order anything right now. I would like someone to call me about picking up the damaged case and crediting the missing ones.

Joyce Adair
Director of Environmental Services
Ferncliff Senior Living
563-555-0183`,
    expected: { rush: false, lines: [] },
  },
  {
    id: "RFQ-2032", channel: "email", from: { name: "Irene Cho", email: "irene.cho@wexlercontrols.example" },
    customerId: "C-1236", owner: "tomas", subject: "Panel build 1187 - material", daysAgo: 1, time: "10:38",
    body: `Hi Tomas,

Material for build 1187, two identical pump panels. The counts below are totals for both. Where it says "or equal" we can take another make.

Contactor, 9A, 120V coil, Schneider LC1D09G7 or equal .......... 4
Overload relay, 4-6A, Schneider LRD10 .......................... 4
Control transformer, 100VA, 480/240 to 120, SqD 9070T100D1 or equal .. 2
Pushbutton, 22mm, green, NO, Schneider XB4BA31 ................. 2
Pushbutton, 22mm, red, NC, Schneider XB4BA42 ................... 2
E-stop, 22mm, twist release, Schneider XB4BS8442 ............... 2
Relay, plug-in, DPDT, 120VAC, IDEC RH2B-UAC120V or equal ....... 8
Socket for the relay above, DIN rail ........................... 8

I need it on our dock in 4 days to hold the build slot. PO is 4471-WC.

Irene Cho
Project Engineer
Wexler Controls
608-555-0182`,
    quoted: { afterMinutes: 38, handlingSeconds: 240, by: "tomas" },
    expected: {
      po: "4471-WC",
      rush: false,
      needByDays: 4,
      lines: [
        line("Contactor, 9A, 120V coil, Schneider LC1D09G7 or equal .......... 4", "SCH-LC1D09G7", 4),
        line("Overload relay, 4-6A, Schneider LRD10 .......................... 4", "SCH-LRD10", 4),
        line("Control transformer, 100VA, 480/240 to 120, SqD 9070T100D1 or equal .. 2", "SQD-9070T100D1", 2),
        line("Pushbutton, 22mm, green, NO, Schneider XB4BA31 ................. 2", "SCH-XB4BA31", 2),
        line("Pushbutton, 22mm, red, NC, Schneider XB4BA42 ................... 2", "SCH-XB4BA42", 2),
        line("E-stop, 22mm, twist release, Schneider XB4BS8442 ............... 2", "SCH-XB4BS8442", 2),
        line("Relay, plug-in, DPDT, 120VAC, IDEC RH2B-UAC120V or equal ....... 8", "IDC-RH2B-UAC120V", 8),
        line("Socket for the relay above, DIN rail ........................... 8", "IDC-SH2B-05", 8, { traits: ["partial"] }),
      ],
    },
  },
  {
    id: "RFQ-2031", channel: "pdf", from: { name: "Kathy Leun", email: "kathy@moundridgequarry.example" },
    customerId: "C-1281", owner: "janelle", subject: "parts request from the crusher", daysAgo: 1, time: "09:12",
    attachment: {
      filename: "scan0092.pdf",
      kind: "scan",
      cover: "Jim types these up in the scale house and the copier out there is on its last legs. Call him if you can't read it, 563-555-0191.\nKathy",
    },
    body: `MOUND RIDGE QUARRY             PARTS REQUEST
PLANT  secondary crusher       PO  M-5518

  4   GATES 5VX9OO         screen drive belts
  2   UCP2O8-24            I-1/2 shaft bearings
  6   FR5-R-1OO            fuses 1OO amp 6OOV
  3   B19.5                heaters size I starter
  3   LOCTITE 242          blue, small tube
  12  BRAKLEEN             the non flamable kind

  haul to shop not the scale house
  J. Stroud`,
    quoted: { afterMinutes: 27, handlingSeconds: 210, by: "janelle", outcome: "won", outcomeAfterDays: 0 },
    expected: {
      po: "M-5518",
      rush: false,
      lines: [
        line("4   GATES 5VX9OO         screen drive belts", "GAT-5VX900", 4, { traits: ["ocr"] }),
        line("2   UCP2O8-24            I-1/2 shaft bearings", "FYH-UCP208-24", 2, { traits: ["ocr"] }),
        line("6   FR5-R-1OO            fuses 1OO amp 6OOV", "BUS-FRS-R-100", 6, { traits: ["ocr"] }),
        line("3   B19.5                heaters size I starter", "SQD-B19.5", 3, { traits: ["slang"] }),
        line("3   LOCTITE 242          blue, small tube", "LOC-24221", 3, { traits: ["partial"] }),
        line("12  BRAKLEEN             the non flamable kind", "CRC-05089", 12, { traits: ["partial"] }),
      ],
    },
  },
  {
    id: "RFQ-2030", channel: "text", from: { name: "Pat Moran", email: "pat@dunleithph.example" },
    customerId: "C-1204", owner: "janelle", subject: "Text: copper and zone valves for tomorrow", daysAgo: 1, time: "07:26",
    body: `Hey Janelle its Pat at Dunleith period I need ten sticks of three quarter type L copper and uh twenty three quarter nineties and ten three quarter tees all sweat. Also two taco double oh seven circulators and four of the three quarter zone valves the Honeywell ones with the end switch. Oh and a pint of the number five pipe dope. Can you have it ready tomorrow morning thanks`,
    expected: {
      rush: false,
      needByDays: 1,
      lines: [
        line("ten sticks of three quarter type L copper", "MUE-CTL-34-10", 10, { traits: ["slang"] }),
        line("twenty three quarter nineties", "MUE-CU90-34", 20, { traits: ["slang"] }),
        line("ten three quarter tees all sweat", "MUE-CUT-34", 10, { traits: ["slang"] }),
        line("two taco double oh seven circulators", "TAC-007-F5", 2, { traits: ["slang"] }),
        line("four of the three quarter zone valves the Honeywell ones with the end switch", "HON-V8043E1012", 4, { alsoAcceptable: ["HON-V8043F1036"], traits: ["slang"] }),
        line("a pint of the number five pipe dope", "REC-25431", 1, { traits: ["slang"] }),
      ],
    },
  },
];
