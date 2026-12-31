import type { Channel, ExpectedOrder } from "@/lib/types";

/**
 * Requests the engine has never been tuned on, with their answer key.
 *
 * `npm run eval` prints totals only for this set, so that its scores stay an
 * honest guess at how the engine does on mail nobody here has seen. If you work
 * on src/lib/engine, please do not read past this comment.
 */
export interface HeldOutRequest {
  id: string;
  channel: Channel;
  from: { name: string; email: string };
  /** Null when the sender is not an account we know. */
  customerId: string | null;
  subject: string;
  /** Local time it arrived. A real date, so "Thursday" has one right answer. */
  received: string;
  body: string;
  expected: ExpectedOrder;
}

export const HELD_OUT: HeldOutRequest[] = [
  /* Ordinary: what a tidy or a hurried but clear person sends. */
  {
    id: "HELD-01",
    channel: "email",
    from: { name: "Brandon Lutz", email: "blutz@kesslerelectric.example" },
    customerId: null,
    subject: "pricing for garage job",
    received: "2027-01-12T09:12",
    body: `Hi there,

Could I get pricing and availability on these please. It's for a detached garage, PO is KG-114.

- QO120 (10 pcs)
- QO215 (2 pcs)
- QO120DF (3 pcs)
- 14/2 romex (2 coils)

I can swing by the counter tomorrow after 2.

Thanks,
Brandon Lutz
Kessler Electric
815-555-0161`,
    expected: {
      po: "KG-114",
      rush: false,
      needByDays: 1,
      lines: [
        { text: "QO120 (10 pcs)", skuId: "SQD-QO120", qty: 10 },
        { text: "QO215 (2 pcs)", skuId: "SQD-QO215", qty: 2 },
        { text: "QO120DF (3 pcs)", skuId: "SQD-QO120DF", qty: 3 },
        { text: "14/2 romex (2 coils)", skuId: "SWR-NMB-14-2-250", qty: 2 },
      ],
    },
  },
  {
    id: "HELD-02",
    channel: "email",
    from: { name: "Alan Thornquist", email: "a.thornquist@sablecreekpaper.example" },
    customerId: null,
    subject: "Purchase inquiry 98213",
    received: "2027-01-11T13:40",
    body: `PURCHASE INQUIRY 98213
Buyer: Alan Thornquist, MRO Purchasing
Please reply by 01/15/2027

ITEM 1
Mfr part no:   LPJ-60SP
Description:   FUSE 60A 600V CLASS J TIME DELAY
Quantity:      12 EA

ITEM 2
Mfr part no:   FRS-R-60
Description:   FUSE 60A 600V CLASS RK5
Quantity:      18 EA

ITEM 3
Mfr part no:   KTK-R-10
Description:   FUSE 10A 600V CLASS CC FAST ACTING
Quantity:      30 EA

ITEM 4
Mfr part no:   JM60030-3CR
Description:   FUSE BLOCK 3 POLE 30A CLASS J
Quantity:      2 EA

Quote firm price and lead time. This inquiry is not an order.`,
    expected: {
      rush: false,
      lines: [
        { text: "LPJ-60SP\nDescription:   FUSE 60A 600V CLASS J TIME DELAY\nQuantity:      12 EA", skuId: "BUS-LPJ-60SP", qty: 12 },
        { text: "FRS-R-60\nDescription:   FUSE 60A 600V CLASS RK5\nQuantity:      18 EA", skuId: "BUS-FRS-R-60", qty: 18 },
        { text: "KTK-R-10\nDescription:   FUSE 10A 600V CLASS CC FAST ACTING\nQuantity:      30 EA", skuId: "BUS-KTK-R-10", qty: 30 },
        { text: "JM60030-3CR\nDescription:   FUSE BLOCK 3 POLE 30A CLASS J\nQuantity:      2 EA", skuId: "BUS-JM60030-3CR", qty: 2 },
      ],
    },
  },
  {
    id: "HELD-03",
    channel: "text",
    from: { name: "Nate (Fulton St)", email: "nate@fultonstreet.example" },
    customerId: null,
    subject: "Text from 815-555-0109",
    received: "2027-01-12T15:52",
    body: `yo its Nate over on Fulton. can you throw 3 coils of 12-2 romex, 1 coil 14-3 and a box of the black button connectors on tomorrow mornings truck`,
    expected: {
      rush: false,
      needByDays: 1,
      lines: [
        { text: "3 coils of 12-2 romex", skuId: "SWR-NMB-12-2-250", qty: 3 },
        { text: "1 coil 14-3", skuId: "SWR-NMB-14-3-250", qty: 1 },
        { text: "a box of the black button connectors", skuId: "ARL-NM94", qty: 1, traits: ["slang"] },
      ],
    },
  },
  {
    id: "HELD-04",
    channel: "email",
    from: { name: "Curt Amundson", email: "curt@amundsonelec.example" },
    customerId: null,
    subject: "Panel changeout material",
    received: "2027-01-11T16:25",
    body: `Team,

Material for the two panel changeouts next week. Quantities are the total for both.

| Qty | U/M | Part     | Notes            |
|-----|-----|----------|------------------|
| 16  | EA  | HOM120   |                  |
| 10  | EA  | HOM115   |                  |
| 4   | EA  | HOM230   | AC and dryer     |
| 2   | EA  | HOM250   | range            |
| 6   | EA  | HOMT2020 | only if in stock |

Please send a quote, no PO yet.

Curt Amundson
Amundson Electric, 608-555-0149`,
    expected: {
      rush: false,
      lines: [
        { text: "16  | EA  | HOM120", skuId: "SQD-HOM120", qty: 16 },
        { text: "10  | EA  | HOM115", skuId: "SQD-HOM115", qty: 10 },
        { text: "4   | EA  | HOM230", skuId: "SQD-HOM230", qty: 4 },
        { text: "2   | EA  | HOM250", skuId: "SQD-HOM250", qty: 2 },
        { text: "6   | EA  | HOMT2020", skuId: "SQD-HOMT2020", qty: 6 },
      ],
    },
  },
  {
    id: "HELD-05",
    channel: "email",
    from: { name: "Shawna Pruitt", email: "spruitt@tricityelectrical.example" },
    customerId: null,
    subject: "bank job conduit",
    received: "2027-01-12T07:35",
    body: `Need a price on the following for the bank job:

1. 3/4" EMT - 40 sticks
2. 3/4" EMT set screw couplings - 50
3. 3/4" EMT set screw connectors - 40
4. 3/4" one hole straps - 2 boxes
5. 1" EMT - 12 sticks
6. 1" EMT set screw connectors - 10

Deliver to 1420 Broadway, there's a loading dock around back. Need it on site Monday 1/18.

Shawna`,
    expected: {
      rush: false,
      needByDays: 6,
      lines: [
        { text: `3/4" EMT - 40 sticks`, skuId: "ALD-EMT-075", qty: 40 },
        { text: `3/4" EMT set screw couplings - 50`, skuId: "RAC-2023", qty: 50 },
        { text: `3/4" EMT set screw connectors - 40`, skuId: "RAC-2123", qty: 40 },
        { text: `3/4" one hole straps - 2 boxes`, skuId: "MIN-STR1H-075", qty: 2 },
        { text: `1" EMT - 12 sticks`, skuId: "ALD-EMT-100", qty: 12 },
        { text: `1" EMT set screw connectors - 10`, skuId: "RAC-2124", qty: 10 },
      ],
    },
  },
  {
    id: "HELD-06",
    channel: "email",
    from: { name: "Marlene Voss", email: "mvoss@vossandsons.example" },
    customerId: null,
    subject: "PO 88213",
    received: "2027-01-08T11:05",
    body: `Please process our PO 88213 per the prices you gave us last week.

QO120      40 ea   @  8.25
QO230       6 ea   @ 19.50
QO260       2 ea   @ 21.75

Ship complete to 3300 Auburn St.

Marlene Voss
Voss & Sons Electric`,
    expected: {
      po: "88213",
      rush: false,
      lines: [
        { text: "QO120      40 ea   @  8.25", skuId: "SQD-QO120", qty: 40, requestedPrice: 8.25 },
        { text: "QO230       6 ea   @ 19.50", skuId: "SQD-QO230", qty: 6, requestedPrice: 19.5 },
        { text: "QO260       2 ea   @ 21.75", skuId: "SQD-QO260", qty: 2, requestedPrice: 21.75 },
      ],
    },
  },
  {
    id: "HELD-07",
    channel: "email",
    from: { name: "Dolores Haskell", email: "dolores@ridgewaypm.example" },
    customerId: null,
    subject: "Electrical parts our maintenance man needs",
    received: "2027-01-12T10:02",
    body: `Good morning, this is Dolores at Ridgeway Property Management. Our maintenance man gave me this list over the phone: a dozen 20 amp Homeline single poles, half a dozen of the 15 amp, and two 50 amp double pole, also Homeline. He said Homeline twice so I think that matters. What would that come to with tax?

Thank you,
Dolores`,
    expected: {
      rush: false,
      lines: [
        { text: "a dozen 20 amp Homeline single poles", skuId: "SQD-HOM120", qty: 12, traits: ["slang"] },
        { text: "half a dozen of the 15 amp", skuId: "SQD-HOM115", qty: 6, traits: ["slang"] },
        { text: "two 50 amp double pole", skuId: "SQD-HOM250", qty: 2, traits: ["slang"] },
      ],
    },
  },
  {
    id: "HELD-08",
    channel: "email",
    from: { name: "Priya Raman", email: "praman@larkmoorfoods.example" },
    customerId: "C-1134",
    subject: "Fuses for the shutdown",
    received: "2027-01-12T08:18",
    body: `Price and lead time on (8) LPS-RK-100SP please. We need them here by the 20th.

Priya Raman
Larkmoor Foods, Plant 2`,
    expected: {
      rush: false,
      needByDays: 8,
      lines: [{ text: "(8) LPS-RK-100SP", skuId: "BUS-LPS-RK-100SP", qty: 8 }],
    },
  },
  {
    id: "HELD-09",
    channel: "email",
    from: { name: "Terry Oakes", email: "terry@oakeselectric.example" },
    customerId: null,
    subject: "service upgrade 2118 Oak Grove",
    received: "2027-01-11T06:48",
    body: `Morning,

Service upgrade at 2118 Oak Grove. I need cut lengths of:

4/0 aluminum SER, 65 ft
#4 bare copper, 25 ft
6/3 romex for the range, 40 ft
2/0 ...no scratch that, already have it

Plus one HOM2100.

Will pick up Wednesday morning.
Terry`,
    expected: {
      rush: false,
      needByDays: 2,
      lines: [
        { text: "4/0 aluminum SER, 65 ft", skuId: "SWR-SER-4-0-4-0-4-0-2-0-AL", qty: 65 },
        { text: "#4 bare copper, 25 ft", skuId: "SWR-BARE-4-STR", qty: 25 },
        { text: "6/3 romex for the range, 40 ft", skuId: "SWR-NMB-6-3", qty: 40 },
        { text: "one HOM2100", skuId: "SQD-HOM2100", qty: 1 },
      ],
    },
  },
  {
    id: "HELD-10",
    channel: "email",
    from: { name: "Gordon Pike", email: "gpike@pikesitework.example" },
    customerId: null,
    subject: "Quote request, lot lighting",
    received: "2027-01-12T11:47",
    body: `Quote please, underground for the parking lot lights at St. Bede's:

2 inch schedule 40 PVC, 30 lengths
2 inch PVC couplings, qty 10
2 inch PVC 90 degree sweeps, qty 4
2 inch PVC male adapters, qty 4
1 inch schedule 40 PVC, 12 lengths

No hurry, we don't dig until the frost is out.

Gordon Pike
Pike Sitework
563-555-0133`,
    expected: {
      rush: false,
      lines: [
        { text: "2 inch schedule 40 PVC, 30 lengths", skuId: "CTX-PVC40-200", qty: 30 },
        { text: "2 inch PVC couplings, qty 10", skuId: "CAR-E940J", qty: 10 },
        { text: "2 inch PVC 90 degree sweeps, qty 4", skuId: "CTX-EL90-PVC-200", qty: 4 },
        { text: "2 inch PVC male adapters, qty 4", skuId: "CAR-E943J", qty: 4 },
        { text: "1 inch schedule 40 PVC, 12 lengths", skuId: "CTX-PVC40-100", qty: 12 },
      ],
    },
  },
  {
    id: "HELD-11",
    channel: "email",
    from: { name: "Kayla Brandvold", email: "kayla@harlemfitout.example" },
    customerId: null,
    subject: "Walnut St devices by unit",
    received: "2027-01-11T10:14",
    body: `Hi,

Device list for the Walnut St apartments, broken out by unit so I can hand the bags to the right guy.

Unit A
  22  T5320-W
  3   GFNT2-W
  8   1451-2W

Unit B
  18  T5320-W
  3   GFNT2-W
  6   1451-2W
  2   1453-2W

White nylon plates to match: 40 duplex, 16 toggle, 6 decora.

PO WAL-302. No rush on this one.

Kayla`,
    expected: {
      po: "WAL-302",
      rush: false,
      lines: [
        { text: "22  T5320-W", skuId: "LEV-T5320-W", qty: 22 },
        { text: "3   GFNT2-W", skuId: "LEV-GFNT2-W", qty: 3 },
        { text: "8   1451-2W", skuId: "LEV-1451-2W", qty: 8 },
        { text: "18  T5320-W", skuId: "LEV-T5320-W", qty: 18 },
        { text: "3   GFNT2-W", skuId: "LEV-GFNT2-W", qty: 3 },
        { text: "6   1451-2W", skuId: "LEV-1451-2W", qty: 6 },
        { text: "2   1453-2W", skuId: "LEV-1453-2W", qty: 2 },
        { text: "40 duplex", skuId: "LEV-80703-W", qty: 40, traits: ["slang"] },
        { text: "16 toggle", skuId: "LEV-80701-W", qty: 16, traits: ["slang"] },
        { text: "6 decora", skuId: "LEV-80401-NW", qty: 6, traits: ["slang"] },
      ],
    },
  },
  {
    id: "HELD-12",
    channel: "email",
    from: { name: "Glenn Sather", email: "gsather@sathercontrols.example" },
    customerId: null,
    subject: "Pump panel parts",
    received: "2027-01-12T13:05",
    body: `Good afternoon,

For a duplex pump panel we are building this week:

Qty 2: LC1D25G7 contactor, 120V coil
Qty 2: LRD21 overload relay
Qty 4: RH2B-UAC120V relay with SH2B-05 socket
Qty 2: XB4BA31 pushbutton, green
Qty 2: XB4BA42 pushbutton, red
Qty 1: 9070T100D1 control transformer

If the sockets are sold separately please quote 4 of those as well.

Glenn Sather
Sather Controls`,
    expected: {
      rush: false,
      lines: [
        { text: "Qty 2: LC1D25G7 contactor, 120V coil", skuId: "SCH-LC1D25G7", qty: 2 },
        { text: "Qty 2: LRD21 overload relay", skuId: "SCH-LRD21", qty: 2 },
        { text: "Qty 4: RH2B-UAC120V relay", skuId: "IDC-RH2B-UAC120V", qty: 4 },
        { text: "SH2B-05 socket", skuId: "IDC-SH2B-05", qty: 4 },
        { text: "Qty 2: XB4BA31 pushbutton, green", skuId: "SCH-XB4BA31", qty: 2 },
        { text: "Qty 2: XB4BA42 pushbutton, red", skuId: "SCH-XB4BA42", qty: 2 },
        { text: "Qty 1: 9070T100D1 control transformer", skuId: "SQD-9070T100D1", qty: 1 },
      ],
    },
  },
  {
    id: "HELD-13",
    channel: "email",
    from: { name: "Marcus Tate", email: "marcus@kettlecreekhvac.example" },
    customerId: null,
    subject: "truck stock",
    received: "2027-01-12T07:14",
    body: `Morning Renee,

Truck stock for Kettle Creek, will call, I'll be by around 3 today.

45/5 round 440 cap x 6
35/5 round 440 cap x 6
7.5 mfd oval 440 x 4
contactor 2 pole 40 amp 24v x 5
contactor 1 pole 40 amp 24v x 2
SPP6 hard start x 3

Marcus`,
    expected: {
      rush: false,
      needByDays: 0,
      lines: [
        { text: "45/5 round 440 cap x 6", skuId: "PKD-TRCFD455", qty: 6 },
        { text: "35/5 round 440 cap x 6", skuId: "PKD-TRCFD355", qty: 6 },
        { text: "7.5 mfd oval 440 x 4", skuId: "PKD-TOCF7.5", qty: 4 },
        { text: "contactor 2 pole 40 amp 24v x 5", skuId: "PKD-C240A", qty: 5 },
        { text: "contactor 1 pole 40 amp 24v x 2", skuId: "PKD-C140A", qty: 2 },
        { text: "SPP6 hard start x 3", skuId: "SUP-SPP6", qty: 3 },
      ],
    },
  },
  {
    id: "HELD-14",
    channel: "email",
    from: { name: "Trish Goodall", email: "office@goodallheating.example" },
    customerId: null,
    subject: "stats and motors",
    received: "2027-01-12T10:58",
    body: `Hi there, Trish in the office, ordering for the guys.

For the Alpine Rd job I need two T6 Pro 2 heat 2 cool thermostats, the number he gave me is TH6220U2000.

For stock: 5 of the T4 Pro, the plain 1 heat 1 cool one, 2 of the T6 Pro wifi, and one locking thermostat guard.

Motors: one 5462 and one 5460, both the rescue kind.

Our PO is 2291. Somebody will pick up Thursday morning.

Thanks so much!
Trish`,
    expected: {
      po: "2291",
      rush: false,
      needByDays: 2,
      lines: [
        { text: "two T6 Pro 2 heat 2 cool thermostats, the number he gave me is TH6220U2000", skuId: "HON-TH6220U2000", qty: 2 },
        { text: "5 of the T4 Pro, the plain 1 heat 1 cool one", skuId: "HON-TH4110U2005", qty: 5, traits: ["slang"] },
        { text: "2 of the T6 Pro wifi", skuId: "HON-TH6320WF2003", qty: 2, traits: ["slang"] },
        { text: "one locking thermostat guard", skuId: "HON-TG511A1000", qty: 1, traits: ["slang"] },
        { text: "one 5462", skuId: "USM-5462", qty: 1 },
        { text: "one 5460", skuId: "USM-5460", qty: 1 },
      ],
    },
  },
  {
    id: "HELD-15",
    channel: "pdf",
    from: { name: "Arlene Fitch", email: "afitch@prairieviewschools.example" },
    customerId: null,
    subject: "RFQ Prairie View Middle School lighting",
    received: "2027-01-11T09:26",
    body: `PRAIRIE VIEW COMMUNITY SCHOOLS
Buildings and Grounds

Request for quotation: Middle School lighting refresh
Installation is over spring break.

Item  Description                                         Quantity
1     LED flat panel, 2x4, selectable lumen and color           48
2     LED flat panel, 2x2, selectable lumen and color           12
3     Exit and emergency light combo, red/green                  6
4     LED T8 tube, 4 ft, 4000K, ballast bypass                 100
5     LED wall pack, small, with photocell                       4

The district is exempt from sales tax. Certificate available on request.

Arlene Fitch, Purchasing
815-555-0140`,
    expected: {
      rush: false,
      lines: [
        { text: "LED flat panel, 2x4, selectable lumen and color           48", skuId: "LIT-CPANL-2X4-ALO6-SWW7-M2", qty: 48 },
        { text: "LED flat panel, 2x2, selectable lumen and color           12", skuId: "LIT-CPANL-2X2-ALO1-SWW7-M4", qty: 12 },
        { text: "Exit and emergency light combo, red/green                  6", skuId: "LIT-ECRG-RD-M6", qty: 6 },
        { text: "LED T8 tube, 4 ft, 4000K, ballast bypass                 100", skuId: "KEY-KT-LED15T8-48GC-840-DX2-G2", qty: 100 },
        { text: "LED wall pack, small, with photocell                       4", skuId: "LIT-TWX1-LED-P2-40K-MVOLT-PE-DDBTXD", qty: 4 },
      ],
    },
  },
  {
    id: "HELD-16",
    channel: "email",
    from: { name: "Hal Brubaker", email: "hbrubaker@stonebridgecastings.example" },
    customerId: null,
    subject: "Disconnects for the dust collector",
    received: "2027-01-12T13:49",
    body: `Please quote one H362 indoor fusible disconnect and three FRS-R-60 fuses to go in it.

Also two DPF222R pullouts with four FRN-R-40 fuses, and one DPU222R.

No substitutions on the H362, the plant is standardized on Square D.

Hal Brubaker
Stonebridge Castings, maintenance`,
    expected: {
      rush: false,
      lines: [
        { text: "one H362 indoor fusible disconnect", skuId: "SQD-H362", qty: 1 },
        { text: "three FRS-R-60 fuses", skuId: "BUS-FRS-R-60", qty: 3 },
        { text: "two DPF222R pullouts", skuId: "ETN-DPF222R", qty: 2 },
        { text: "four FRN-R-40 fuses", skuId: "BUS-FRN-R-40", qty: 4 },
        { text: "one DPU222R", skuId: "ETN-DPU222R", qty: 1 },
      ],
    },
  },
  {
    id: "HELD-17",
    channel: "text",
    from: { name: "Dewey (Northtown)", email: "dewey@northtownrefrig.example" },
    customerId: null,
    subject: "Text from 608-555-0177",
    received: "2027-01-12T16:31",
    body: `Hey its Dewey w Northtown. Need for tomorrow am
2 jugs 410a
1 jug 454b
1 drum 134a
4 contactors 2 pole 30 amp 24v
2 90-340 fan relays
my epa card is on file from last yr. thx`,
    expected: {
      rush: false,
      needByDays: 1,
      lines: [
        { text: "2 jugs 410a", skuId: "NRI-R410A-25", qty: 2, traits: ["slang"] },
        { text: "1 jug 454b", skuId: "CHE-R454B-20", qty: 1, traits: ["slang"] },
        { text: "1 drum 134a", skuId: "NRI-R134A-30", qty: 1, traits: ["slang"] },
        { text: "4 contactors 2 pole 30 amp 24v", skuId: "PKD-C230A", qty: 4 },
        { text: "2 90-340 fan relays", skuId: "WRO-90-340", qty: 2 },
      ],
    },
  },
  {
    id: "HELD-18",
    channel: "email",
    from: { name: "Wendell Krause", email: "wkrause@tririvergrain.example" },
    customerId: null,
    subject: "PM parts, legs 1 and 4",
    received: "2027-01-11T07:20",
    body: `Need these for the January PM. Charge them to PO 61877.

4 - 6205-2RS
2 - 6308-2RS
6 - A42 belts
3 - B68 belts
2 - UCP207-23 pillow blocks
1 - AK56H sheave with a 7/8 H bushing
6 - cans of Brakleen

UPS ground to the elevator, 8801 Meridian Rd. Second week of February is fine.

Wendell Krause
Tri River Grain, maintenance planner`,
    expected: {
      po: "61877",
      rush: false,
      lines: [
        { text: "4 - 6205-2RS", skuId: "SKF-6205-2RSH", qty: 4 },
        { text: "2 - 6308-2RS", skuId: "SKF-6308-2RS1", qty: 2 },
        { text: "6 - A42 belts", skuId: "GAT-A42", qty: 6 },
        { text: "3 - B68 belts", skuId: "GAT-B68", qty: 3 },
        { text: "2 - UCP207-23 pillow blocks", skuId: "FYH-UCP207-23", qty: 2 },
        { text: "1 - AK56H sheave", skuId: "BRO-AK56H", qty: 1 },
        { text: "a 7/8 H bushing", skuId: "BRO-H-7-8", qty: 1 },
        { text: "6 - cans of Brakleen", skuId: "CRC-05089", qty: 6 },
      ],
    },
  },
  {
    id: "HELD-19",
    channel: "email",
    from: { name: "Sister Agnes Mullen", email: "facilities@stcolumbkille.example" },
    customerId: null,
    subject: "Filter order, first quarter",
    received: "2027-01-12T09:40",
    body: `Good morning,

Here is our filter order for the quarter, by building.

School: 20x25x1 pleated MERV 8, 4 cases. 16x25x1, same kind, 3 cases.
Gym: 24x24x2 MERV 8, 6 cases.
Rectory: two of the Aprilaire 213 and one 35 water panel.
Clinic: they want MERV 13. 24 filters, size 20x20x1.

Would you deliver to the school office? Someone is there until four.

God bless,
Sr. Agnes`,
    expected: {
      rush: false,
      lines: [
        { text: "20x25x1 pleated MERV 8, 4 cases", skuId: "FLA-PL8-20251", qty: 4 },
        { text: "16x25x1, same kind, 3 cases", skuId: "FLA-PL8-16251", qty: 3 },
        { text: "24x24x2 MERV 8, 6 cases", skuId: "FLA-PL8-24242", qty: 6 },
        { text: "two of the Aprilaire 213", skuId: "APR-213", qty: 2 },
        { text: "one 35 water panel", skuId: "APR-35", qty: 1 },
        { text: "MERV 13. 24 filters, size 20x20x1", skuId: "FLA-PL13-20201", qty: 2, traits: ["uom"] },
      ],
    },
  },
  {
    id: "HELD-20",
    channel: "email",
    from: { name: "Ike Lindgren", email: "ike@lindgrenplumbing.example" },
    customerId: null,
    subject: "boiler room",
    received: "2027-01-12T06:55",
    body: `3/4 type L, 6 sticks
1/2 type L, 4 sticks
3/4 90s, 25
3/4 couplings, 20
3/4 tees, 10
1/2 couplings, 20
3/4 male adapters, 8
3/4 ball valves, 4
all copper sweat

a Taco 007 and a number 30 Extrol
and one coil of 3/8 refrigeration tubing for the ice machine while you're at it

Ike`,
    expected: {
      rush: false,
      lines: [
        { text: "3/4 type L, 6 sticks", skuId: "MUE-CTL-34-10", qty: 6 },
        { text: "1/2 type L, 4 sticks", skuId: "MUE-CTL-12-10", qty: 4 },
        { text: "3/4 90s, 25", skuId: "MUE-CU90-34", qty: 25, traits: ["partial"] },
        { text: "3/4 couplings, 20", skuId: "MUE-CUC-34", qty: 20, traits: ["partial"] },
        { text: "3/4 tees, 10", skuId: "MUE-CUT-34", qty: 10, traits: ["partial"] },
        { text: "1/2 couplings, 20", skuId: "MUE-CUC-12", qty: 20, traits: ["partial"] },
        { text: "3/4 male adapters, 8", skuId: "MUE-CUMA-34", qty: 8, traits: ["partial"] },
        { text: "3/4 ball valves, 4", skuId: "APO-70-204-01", qty: 4, traits: ["partial"] },
        { text: "a Taco 007", skuId: "TAC-007-F5", qty: 1 },
        { text: "a number 30 Extrol", skuId: "AMT-EX-30", qty: 1, traits: ["slang"] },
        { text: "one coil of 3/8 refrigeration tubing", skuId: "MUE-ACR-38-50", qty: 1, traits: ["slang"] },
      ],
    },
  },
  /* Nasty: the ones that make a new hire ask for help. */
  {
    id: "HELD-21",
    channel: "pdf",
    from: { name: "Marco Bellini", email: "fax@bellinirefrig.example" },
    customerId: null,
    subject: "Fax from 815 555 0118, 1 page",
    received: "2027-01-12T07:03",
    body: `ATTN COUNTER PLS QUOTE ASAP 12 FRN R 30 6 FRN R 60 AND 3 FRS R 100 ALSO 10 AGC 5 GLASS WILL CALL TODAY THX MARCO 815 555 0118`,
    expected: {
      rush: true,
      needByDays: 0,
      lines: [
        { text: "12 FRN R 30", skuId: "BUS-FRN-R-30", qty: 12 },
        { text: "6 FRN R 60", skuId: "BUS-FRN-R-60", qty: 6 },
        { text: "3 FRS R 100", skuId: "BUS-FRS-R-100", qty: 3 },
        { text: "10 AGC 5 GLASS", skuId: "BUS-AGC-5", qty: 10 },
      ],
    },
  },
  {
    id: "HELD-22",
    channel: "pdf",
    from: { name: "Scanner", email: "copier3@sablecreekpaper.example" },
    customerId: null,
    subject: "Scan_20270112_0007",
    received: "2027-01-12T08:44",
    body: `SABLE CREEK PAPER            MATERlAL REQUEST
P.0. NO.  44712              DATE  O1/12/27
DEPT  Finishing              NEEDED BY  O1/15/27

QTY   UM   PART NO.       DESCRIPTI0N
l2    EA   LPJ-3OSP       FUSE CL J 3OA 6OOV
6     EA   FRN-R-lOO      FUSE RK5 lOOA 25OV
2O    EA   KTK-R-lO       FUSE CL CC lOA FAST
4     EA   QO23O          BREAKER 2P 3OA SQ D

REQUESTED BY  B. Yoder       APPR  __________`,
    expected: {
      po: "44712",
      rush: false,
      needByDays: 3,
      lines: [
        { text: "l2    EA   LPJ-3OSP", skuId: "BUS-LPJ-30SP", qty: 12, traits: ["ocr"] },
        { text: "6     EA   FRN-R-lOO", skuId: "BUS-FRN-R-100", qty: 6, traits: ["ocr"] },
        { text: "2O    EA   KTK-R-lO", skuId: "BUS-KTK-R-10", qty: 20, traits: ["ocr"] },
        { text: "4     EA   QO23O", skuId: "SQD-QO230", qty: 4, traits: ["ocr"] },
      ],
    },
  },
  {
    id: "HELD-23",
    channel: "text",
    from: { name: "Weber St crew", email: "weberst@tricityelectrical.example" },
    customerId: null,
    subject: "Text from 815-555-0174",
    received: "2027-01-12T06:22",
    body: `for Weber St
25 3/4 emt couplings set screw
10 1/2 emt connectors set screw
6 1-1/4 emt
2 2 inch pvc sweeps
100 1/2 one hole straps
6 sticks 3/8 all thread
2 boxes yellow wire nuts`,
    expected: {
      rush: false,
      lines: [
        { text: "25 3/4 emt couplings set screw", skuId: "RAC-2023", qty: 25 },
        { text: "10 1/2 emt connectors set screw", skuId: "RAC-2122", qty: 10 },
        { text: "6 1-1/4 emt", skuId: "ALD-EMT-125", qty: 6 },
        { text: "2 2 inch pvc sweeps", skuId: "CTX-EL90-PVC-200", qty: 2 },
        { text: "100 1/2 one hole straps", skuId: "MIN-STR1H-050", qty: 1, traits: ["uom"] },
        { text: "6 sticks 3/8 all thread", skuId: "DOT-ATR-038-10", qty: 6 },
        { text: "2 boxes yellow wire nuts", skuId: "IDL-30-074", qty: 2 },
      ],
    },
  },
  {
    id: "HELD-24",
    channel: "email",
    from: { name: "Dave Kinzer", email: "dkinzer@kinzerwiring.example" },
    customerId: null,
    subject: "list for tmrw",
    received: "2027-01-12T14:10",
    body: `Hey, list for tomorrow

10 BR120
4 BR115
2 BR250
3 rolls 14-2 romex

wait make the BR120s 14 not 10, and drop the romex, Benny found some on the truck

thanks
Dave`,
    expected: {
      rush: false,
      needByDays: 1,
      lines: [
        { text: "10 BR120", skuId: "ETN-BR120", qty: 14 },
        { text: "4 BR115", skuId: "ETN-BR115", qty: 4 },
        { text: "2 BR250", skuId: "ETN-BR250", qty: 2 },
      ],
    },
  },
  {
    id: "HELD-25",
    channel: "email",
    from: { name: "Lena Ortiz", email: "lena@harlemfitout.example" },
    customerId: null,
    subject: "QO singles and doubles",
    received: "2027-01-12T12:30",
    body: `Need 3 each of QO115, QO120 and QO130, plus 2 each QO220 & QO230. PO# is 2027-0044.

Lena`,
    expected: {
      po: "2027-0044",
      rush: false,
      lines: [
        { text: "3 each of QO115", skuId: "SQD-QO115", qty: 3 },
        { text: "QO120", skuId: "SQD-QO120", qty: 3 },
        { text: "QO130", skuId: "SQD-QO130", qty: 3 },
        { text: "2 each QO220", skuId: "SQD-QO220", qty: 2 },
        { text: "QO230", skuId: "SQD-QO230", qty: 2 },
      ],
    },
  },
  {
    id: "HELD-26",
    channel: "email",
    from: { name: "Glenn Sather", email: "gsather@sathercontrols.example" },
    customerId: null,
    subject: "VFD panel fuses",
    received: "2027-01-11T15:15",
    body: `We have 3 identical drive panels to refuse. Each panel takes 3 JTD060 and 2 KLDR002. Can you quote enough for all three panels plus one spare set?

Glenn Sather
Sather Controls`,
    expected: {
      rush: false,
      lines: [
        { text: "3 JTD060", skuId: "BUS-LPJ-60SP", qty: 12, traits: ["cross-reference", "ambiguous"] },
        { text: "2 KLDR002", skuId: "BUS-FNQ-R-2", qty: 8, traits: ["cross-reference", "ambiguous"] },
      ],
    },
  },
  {
    id: "HELD-27",
    channel: "text",
    from: { name: "Efraín Montoya", email: "efrain@electricidadmontoya.example" },
    customerId: null,
    subject: "Text from 815-555-0152",
    received: "2027-01-12T09:55",
    body: `Buenos días, habla Efraín de Electricidad Montoya. Para el jueves necesito por favor:
- 5 rollos de romex 12-2
- 30 tramos de tubo EMT de 1/2
- 40 coples EMT de 1/2 de tornillo
- 8 breakers QO de 20 amperes de un polo
Mándeme el total por favor. PO 1187. Gracias.`,
    expected: {
      po: "1187",
      rush: false,
      needByDays: 2,
      lines: [
        { text: "5 rollos de romex 12-2", skuId: "SWR-NMB-12-2-250", qty: 5 },
        { text: "30 tramos de tubo EMT de 1/2", skuId: "ALD-EMT-050", qty: 30 },
        { text: "40 coples EMT de 1/2 de tornillo", skuId: "RAC-2022", qty: 40 },
        { text: "8 breakers QO de 20 amperes de un polo", skuId: "SQD-QO120", qty: 8 },
      ],
    },
  },
  {
    id: "HELD-28",
    channel: "email",
    from: { name: "Bill Yoder", email: "byoder@sablecreekpaper.example" },
    customerId: null,
    subject: "Crib restock, week 2",
    received: "2027-01-11T14:02",
    body: `Order column is what we need.

Bin    Part         On hand   Min   Max   Order
A-04   FRN-R-30          22    10    40      18
A-05   FRN-R-60          11    10    20       0
A-06   FRS-R-20           3    10    30      27
A-11   LPJ-30SP          12    12    24      12
A-12   LPJ-60SP           9     6    12       0
B-02   AGC-5              4    20    50      46`,
    expected: {
      rush: false,
      lines: [
        { text: "FRN-R-30          22    10    40      18", skuId: "BUS-FRN-R-30", qty: 18 },
        { text: "FRS-R-20           3    10    30      27", skuId: "BUS-FRS-R-20", qty: 27 },
        { text: "LPJ-30SP          12    12    24      12", skuId: "BUS-LPJ-30SP", qty: 12 },
        { text: "AGC-5              4    20    50      46", skuId: "BUS-AGC-5", qty: 46 },
      ],
    },
  },
  {
    id: "HELD-29",
    channel: "email",
    from: { name: "Walt Emery", email: "walt@emeryservice.example" },
    customerId: null,
    subject: "Re: Emery Service, breakers",
    received: "2027-01-12T10:21",
    body: `Yes go ahead with all of it, but only 2 of the 60s this time. PO 33210.

Sent from my iPhone

> On Jan 11, 2027, at 3:41 PM, Renee Kowalczyk wrote:
>
> Hi Walt, this is what I have so far, want me to run it?
>
> 6   CH230
> 4   CH260
> 10  CH120
>
> Renee`,
    expected: {
      po: "33210",
      rush: false,
      lines: [
        { text: "6   CH230", skuId: "ETN-CH230", qty: 6 },
        { text: "4   CH260", skuId: "ETN-CH260", qty: 2 },
        { text: "10  CH120", skuId: "ETN-CH120", qty: 10 },
      ],
    },
  },
  {
    id: "HELD-30",
    channel: "email",
    from: { name: "Lena Ortiz", email: "lena@harlemfitout.example" },
    customerId: null,
    subject: "Return on invoice 22981",
    received: "2027-01-12T13:20",
    body: `Hi, my guy is dropping off 3 QO120 and 1 HOM230 from invoice 22981 this afternoon, never opened. Can you email the credit memo to accounting when it's done?

Lena`,
    expected: { rush: false, lines: [] },
  },
  {
    id: "HELD-31",
    channel: "email",
    from: { name: "Distributor Relations", email: "pricing@fusemaker.example" },
    customerId: null,
    subject: "Price action effective March 1, 2027",
    received: "2027-01-11T09:00",
    body: `Dear Valued Channel Partner,

Effective with shipments on March 1, 2027, list prices will increase as follows:

LPJ series       6.5%
FRN-R series     4.0%
KTK-R series     4.0%

Orders entered by February 26, 2027 for shipment before March 15 will be honored at current pricing. Revised price files will be available on the partner portal.

Thank you for your continued partnership.`,
    expected: { rush: false, lines: [] },
  },
  {
    id: "HELD-32",
    channel: "email",
    from: { name: "Gina Falco", email: "gina@falcobros.example" },
    customerId: null,
    subject: "FW: rooftop list",
    received: "2027-01-12T11:15",
    body: `&nbsp;Please quote:<br><br>&bull; 20 &ndash; 3/4&quot; EMT<br>&bull; 20 &ndash; 3/4&quot; EMT compression couplings<br>&bull; 8 &ndash; 3/4&quot; PVC LB<br>&bull; 4 &ndash; weatherproof in-use covers, single gang<br><br>Thanks,<br>Gina`,
    expected: {
      rush: false,
      lines: [
        { text: "20 &ndash; 3/4&quot; EMT<br>", skuId: "ALD-EMT-075", qty: 20 },
        { text: "20 &ndash; 3/4&quot; EMT compression couplings", skuId: "RAC-2923RT", qty: 20 },
        { text: "8 &ndash; 3/4&quot; PVC LB", skuId: "CAR-E986E", qty: 8 },
        { text: "4 &ndash; weatherproof in-use covers, single gang", skuId: "TAY-MM420C", qty: 4 },
      ],
    },
  },
  {
    id: "HELD-33",
    channel: "email",
    from: { name: "Curt Amundson", email: "curt@amundsonelec.example" },
    customerId: null,
    subject: "wire for the clinic",
    received: "2027-01-12T09:31",
    body: `1500' #12 stranded THHN black, 1000' white, 500' green.
#10 stranded: black 500', white 500', green 500'.
50 deep 4 square boxes and 50 single gang mud rings to go with it.

Curt`,
    expected: {
      rush: false,
      lines: [
        { text: "1500' #12 stranded THHN black", skuId: "SWR-THHN-12-STR-BLK-500", qty: 3, traits: ["uom"] },
        { text: "1000' white", skuId: "SWR-THHN-12-STR-WHT-500", qty: 2, traits: ["uom"] },
        { text: "500' green", skuId: "SWR-THHN-12-STR-GRN-500", qty: 1, traits: ["uom"] },
        { text: "black 500'", skuId: "SWR-THHN-10-STR-BLK-500", qty: 1, traits: ["uom"] },
        { text: "white 500'", skuId: "SWR-THHN-10-STR-WHT-500", qty: 1, traits: ["uom"] },
        { text: "green 500'", skuId: "SWR-THHN-10-STR-GRN-500", qty: 1, traits: ["uom"] },
        { text: "50 deep 4 square boxes", skuId: "RAC-232", qty: 50 },
        { text: "50 single gang mud rings", skuId: "RAC-768", qty: 50 },
      ],
    },
  },
  {
    id: "HELD-34",
    channel: "email",
    from: { name: "Rob Tillman", email: "rob@tillmanpower.example" },
    customerId: null,
    subject: "price check against another quote",
    received: "2027-01-11T10:40",
    body: `The other house has 1/2 EMT set screw connectors at $62.00/C and #12 stranded THHN at $178/M. Can you match that on 300 connectors, 4 reels black and 2 reels white? If you can I'll send the PO this afternoon.

Rob`,
    expected: {
      rush: false,
      lines: [
        { text: "300 connectors", skuId: "RAC-2122", qty: 300, requestedPrice: 0.62 },
        { text: "4 reels black", skuId: "SWR-THHN-12-STR-BLK-500", qty: 4, requestedPrice: 89, traits: ["below-floor"] },
        { text: "2 reels white", skuId: "SWR-THHN-12-STR-WHT-500", qty: 2, requestedPrice: 89, traits: ["below-floor"] },
      ],
    },
  },
  {
    id: "HELD-35",
    channel: "text",
    from: { name: "Rudy Kessel", email: "rudy@kettlecreekhvac.example" },
    customerId: null,
    subject: "Voicemail from 815-555-0166",
    received: "2027-01-12T07:27",
    body: `hey it's rudy uh I need ten queue oh one twenties and five queue oh two thirties and then a hundred and twenty feet of number six bare solid um and also two of the ground fault breakers the twenty amp single pole for square d queue oh and I'll grab it around noon today thanks bye`,
    expected: {
      rush: false,
      needByDays: 0,
      lines: [
        { text: "ten queue oh one twenties", skuId: "SQD-QO120", qty: 10, traits: ["slang"] },
        { text: "five queue oh two thirties", skuId: "SQD-QO230", qty: 5, traits: ["slang"] },
        { text: "a hundred and twenty feet of number six bare solid", skuId: "SWR-BARE-6-SOL", qty: 120, traits: ["slang"] },
        { text: "two of the ground fault breakers the twenty amp single pole for square d queue oh", skuId: "SQD-QO120GFI", qty: 2, traits: ["slang"] },
      ],
    },
  },
  {
    id: "HELD-36",
    channel: "email",
    from: { name: "Shawna Pruitt", email: "spruitt@tricityelectrical.example" },
    customerId: null,
    subject: "couple of typos probably",
    received: "2027-01-12T16:04",
    body: `Typing this with gloves on.

6 HOM12O
4 HOM23o
3 QQ120
2 LJP30SP
5 1451-W2
1 QO2120 I think? the double pole 20

Shawna`,
    expected: {
      rush: false,
      lines: [
        { text: "6 HOM12O", skuId: "SQD-HOM120", qty: 6, traits: ["typo"] },
        { text: "4 HOM23o", skuId: "SQD-HOM230", qty: 4, traits: ["typo"] },
        { text: "3 QQ120", skuId: "SQD-QO120", qty: 3, traits: ["typo"] },
        { text: "2 LJP30SP", skuId: "BUS-LPJ-30SP", qty: 2, traits: ["typo"] },
        { text: "5 1451-W2", skuId: "LEV-1451-2W", qty: 5, traits: ["typo"] },
        { text: "1 QO2120 I think? the double pole 20", skuId: "SQD-QO220", qty: 1, traits: ["typo"] },
      ],
    },
  },
  {
    id: "HELD-37",
    channel: "email",
    from: { name: "Walt Emery", email: "walt@emeryservice.example" },
    customerId: null,
    subject: "fuses, spelled how my guy wrote them",
    received: "2027-01-11T08:33",
    body: `FRN R30 - need 10
LPS RK 30 SP - need 3
FNQ R 5 - need 6
AT DR 15 - need 4
BR1 20 - need 8
QO 2 40 - need 2

PO#33214`,
    expected: {
      po: "33214",
      rush: false,
      lines: [
        { text: "FRN R30 - need 10", skuId: "BUS-FRN-R-30", qty: 10 },
        { text: "LPS RK 30 SP - need 3", skuId: "BUS-LPS-RK-30SP", qty: 3 },
        { text: "FNQ R 5 - need 6", skuId: "BUS-FNQ-R-5", qty: 6 },
        { text: "AT DR 15 - need 4", skuId: "BUS-LP-CC-15", qty: 4, traits: ["cross-reference"] },
        { text: "BR1 20 - need 8", skuId: "ETN-BR120", qty: 8 },
        { text: "QO 2 40 - need 2", skuId: "SQD-QO240", qty: 2 },
      ],
    },
  },
  {
    id: "HELD-38",
    channel: "email",
    from: { name: "Tina Marsh", email: "tmarsh@ridgewaypm.example" },
    customerId: null,
    subject: "Unit 214 no power to range",
    received: "2027-01-12T09:47",
    body: `Hi, Tina at Ridgeway. Unit 214 at 6620 E State St has no power to the range, panel is a 200A Square D QO, circuits 14/16. Tenant is home after 3:00, gate code 4471, my cell is 815-555-0127. Paul says the 50 amp two pole is fried and so is the range outlet. Need one of each today if at all possible, exact same brand please, no substitutes. If you have the 14-50 cover plates I'll take 1.`,
    expected: {
      rush: true,
      needByDays: 0,
      noSubs: true,
      lines: [
        { text: "50 amp two pole", skuId: "SQD-QO250", qty: 1, traits: ["slang"] },
        { text: "range outlet", skuId: "LEV-279", qty: 1, traits: ["slang"] },
        { text: "14-50 cover plates I'll take 1", skuId: null, qty: 1, traits: ["not-carried"] },
      ],
    },
  },
  {
    id: "HELD-39",
    channel: "email",
    from: { name: "Dave Kinzer", email: "dkinzer@kinzerwiring.example" },
    customerId: null,
    subject: "same as the other guys quoted",
    received: "2027-01-11T12:12",
    body: `Renee, here's what I sent the other place. Tell me what you can do.

2 ea Zinsco type Q 20A double pole
1 ea FPE Stab-Lok 30/2
12 ea THQL1120
4 ea THQL2130, and same count in the 50 amp

They said 3 weeks on the Zinsco. Thanks, Dave`,
    expected: {
      rush: false,
      lines: [
        { text: "2 ea Zinsco type Q 20A double pole", skuId: null, qty: 2, traits: ["not-carried"] },
        { text: "1 ea FPE Stab-Lok 30/2", skuId: null, qty: 1, traits: ["not-carried"] },
        { text: "12 ea THQL1120", skuId: "GEI-THQL1120", qty: 12 },
        { text: "4 ea THQL2130", skuId: "GEI-THQL2130", qty: 4 },
        { text: "same count in the 50 amp", skuId: "GEI-THQL2150", qty: 4 },
      ],
    },
  },
  {
    id: "HELD-40",
    channel: "email",
    from: { name: "Marcus Tate", email: "marcus@kettlecreekhvac.example" },
    customerId: null,
    subject: "nameplate",
    received: "2027-01-12T17:52",
    body: `Unit down over a server room and the other rooftop can't carry it alone. Need one condenser fan motor, this is off the nameplate:

MOD K55HXNFB-9527     SER A08
HP 1/4   RPM 1075   V 208-230   PH 1   HZ 60
A 1.9    FR 48Y     ENCL TEAO   INS B
CAP 5MFD 370V

If it doesn't come with the cap throw one of those in. 1/2 inch shaft.

Marcus, 815-555-0166`,
    expected: {
      rush: true,
      lines: [
        {
          text: "one condenser fan motor, this is off the nameplate:\n\nMOD K55HXNFB-9527     SER A08\nHP 1/4   RPM 1075   V 208-230   PH 1   HZ 60",
          skuId: "FAS-D7909",
          alsoAcceptable: ["USM-5462"],
          qty: 1,
          traits: ["partial"],
        },
        { text: "CAP 5MFD 370V", skuId: "PKD-TOCF5", alsoAcceptable: ["PKD-TOC5"], qty: 1, traits: ["partial"] },
      ],
    },
  },
];
