import type { HeldOutRequest } from "./held-out";

/**
 * Blind requests: 60 written, with their answer key, by a separate AI agent that
 * was given our catalog and our accounts and never saw the engine. No parts
 * expert has checked them. They were scored once, when the engine was finished,
 * and nothing was changed after that. Tuning on them would make the score worth
 * as little as that of the practice requests.
 */
export const BLIND: HeldOutRequest[] = [
  {
    id: "DAY-01",
    channel: "email",
    from: { name: "Kyle Amundson", email: "kyle@riverwardelectric.example" },
    customerId: "C-1211",
    subject: "linden st rough in",
    received: "2027-01-12T06:41",
    body: `Morning, can you pull this for me

6 rolls 12-2 romex
3 rolls 14-2
1 roll 14-3
50 single gang nail on boxes, the 18s
15 two gang nail ons
1 box red wire nuts
10 BR120
2 BR230

Guys are there all day so whenever the truck is out that way is fine.

Kyle`,
    expected: {
      rush: false,
      lines: [
        { text: "6 rolls 12-2 romex", skuId: "SWR-NMB-12-2-250", qty: 6 },
        { text: "3 rolls 14-2", skuId: "SWR-NMB-14-2-250", qty: 3 },
        { text: "1 roll 14-3", skuId: "SWR-NMB-14-3-250", qty: 1 },
        { text: "50 single gang nail on boxes, the 18s", skuId: "CAR-B118A", qty: 50 },
        { text: "15 two gang nail ons", skuId: "CAR-B232A", qty: 15 },
        { text: "1 box red wire nuts", skuId: "IDL-30-076", alsoAcceptable: ["IDL-30-452"], qty: 1 },
        { text: "10 BR120", skuId: "ETN-BR120", qty: 10 },
        { text: "2 BR230", skuId: "ETN-BR230", qty: 2 },
      ],
    },
  },
  {
    id: "DAY-02",
    channel: "text",
    from: { name: "6085550148", email: "6085550148@sms.example" },
    customerId: null,
    subject: "",
    received: "2027-06-22T13:05",
    body: `hey its Dale w Sandhill Air, got a no cool over by the middle school. need a 45/5 440 round and a 2 pole 30a contactor w 24v coil asap, ok if i grab em this afternoon?`,
    expected: {
      rush: true,
      needByDays: 0,
      lines: [
        { text: "a 45/5 440 round", skuId: "PKD-TRCFD455", qty: 1 },
        { text: "a 2 pole 30a contactor w 24v coil", skuId: "PKD-C230A", qty: 1 },
      ],
    },
  },
  {
    id: "DAY-03",
    channel: "pdf",
    from: { name: "Owen Tibbets", email: "otibbets@kettleridge.example" },
    customerId: "C-1088",
    subject: "PO 27-0418 attached",
    received: "2027-01-27T15:22",
    body: `KETTLERIDGE MECHANICAL                              PURCHASE ORDER

PO NUMBER    27-0418                 PO DATE        01/27/2027
BUYER        O. Tibbets              REQ'D ON SITE  02/05/2027
TERMS        Net 30                  FREIGHT        Prepaid
SHIP TO      Job trailer, 4th Street Clinic, gate B

LN  QTY  UM  ITEM / DESCRIPTION                               UNIT        EXT
1     4  EA  TH6220U2000 T6 PRO THERMOSTAT 2H/2C             78.50     314.00
2     2  EA  LITTLE GIANT VCMA-20ULS CONDENSATE PUMP         64.00     128.00
3     6  EA  LINE SET 3/8 X 7/8 X 50'                       189.00    1134.00
4     6  EA  CONDENSER PAD 36 X 36 X 3                       38.25     229.50
5     6  EA  AC WHIP 3/4 X 6'                                21.40     128.40

                                              SUBTOTAL                1933.90
                                              SALES TAX                EXEMPT

Show PO number on all packages and invoices. Backorders must be approved.`,
    expected: {
      po: "27-0418",
      rush: false,
      needByDays: 9,
      lines: [
        { text: "4  EA  TH6220U2000 T6 PRO THERMOSTAT 2H/2C             78.50", skuId: "HON-TH6220U2000", qty: 4, requestedPrice: 78.5 },
        { text: "2  EA  LITTLE GIANT VCMA-20ULS CONDENSATE PUMP         64.00", skuId: "LGP-VCMA-20ULS", qty: 2, requestedPrice: 64 },
        { text: "6  EA  LINE SET 3/8 X 7/8 X 50'                       189.00", skuId: "MUE-LS-38-78-50", qty: 6, requestedPrice: 189 },
        { text: "6  EA  CONDENSER PAD 36 X 36 X 3                       38.25", skuId: "DIV-UC3636-3", qty: 6, requestedPrice: 38.25 },
        { text: "6  EA  AC WHIP 3/4 X 6'                                21.40", skuId: "DIV-WHIP-075-6-8", qty: 6, requestedPrice: 21.4 },
      ],
    },
  },
  {
    id: "DAY-04",
    channel: "email",
    from: { name: "Linda Faye Burke", email: "lburke@marrowcreekschools.example" },
    customerId: "C-1119",
    subject: "RFQ 27-014 Air filters",
    received: "2027-02-09T10:15",
    body: `Marrow Creek Community Schools is requesting pricing and availability on the following air filters for the spring change out. All are to be pleated, MERV 8, nominal sizes as shown.

1. 20x20x2, 144 each
2. 24x24x2, 96 each
3. 12x24x2, 48 each
4. 16x25x2, 60 each
5. 16x20x1, 36 each
6. 20x25x4, 24 each
7. 18x18x1, 24 each

Quotes are due in this office by 2:00 p.m. on Friday, February 19. Delivery is required no later than March 12, to the bus garage, receiving hours 7:00 to 2:00.

Please reference RFQ 27-014 on your quote. This is a request for quotation and not an order.

Linda Faye Burke
Business Office
Marrow Creek Community Schools`,
    expected: {
      rush: false,
      needByDays: 31,
      lines: [
        { text: "20x20x2, 144 each", skuId: "FLA-PL8-20202", qty: 12 },
        { text: "24x24x2, 96 each", skuId: "FLA-PL8-24242", qty: 8 },
        { text: "12x24x2, 48 each", skuId: "FLA-PL8-12242", qty: 4 },
        { text: "16x25x2, 60 each", skuId: "FLA-PL8-16252", qty: 5 },
        { text: "16x20x1, 36 each", skuId: "FLA-PL8-16201", qty: 3 },
        { text: "20x25x4, 24 each", skuId: "FLA-PL8-20254", qty: 4 },
        { text: "18x18x1, 24 each", skuId: null, qty: 24 },
      ],
    },
  },
  {
    id: "DAY-05",
    channel: "email",
    from: { name: "Carla Nygaard", email: "carla@blufflinemech.example" },
    customerId: "C-1103",
    subject: "FW: stuff for Harmon job",
    received: "2027-06-15T07:52",
    body: `Can you get this ready for Dustin? He'll be by tomorrow morning. Put it on PO 6127.

Thanks,
Carla

-----Original Message-----
From: Dustin Hale
Sent: Monday, June 14, 2027 5:48 PM
To: Carla Nygaard
Subject: stuff for Harmon job

2 condensor fan motors 1/3 horse 1075 230v
2 7.5 mfd caps to go with them
1 22" fan blade 3 blade cw
3 dual caps 35/5 440
1 gal nu-brite
2 cans of the no rinse evap foam

dustin

-----Original Message-----
From: Order Desk
Sent: Friday, June 4, 2027 2:10 PM
To: Carla Nygaard
Subject: RE: order

Carla, this went out on the truck today:
1  TH4110U2005
1  SPP6
4  PL8-16251 filters
Thank you for your business`,
    expected: {
      po: "6127",
      rush: false,
      needByDays: 1,
      lines: [
        { text: "2 condensor fan motors 1/3 horse 1075 230v", skuId: "USM-1861", alsoAcceptable: ["FAS-D7908", "CEN-ORM5458BF", "USM-5462"], qty: 2 },
        { text: "2 7.5 mfd caps to go with them", skuId: "PKD-TOCF7.5", alsoAcceptable: ["PKD-TOC7.5"], qty: 2 },
        { text: `1 22" fan blade 3 blade cw`, skuId: "LAU-60557301", qty: 1 },
        { text: "3 dual caps 35/5 440", skuId: "PKD-TRCFD355", alsoAcceptable: ["PKD-TOCFD355"], qty: 3 },
        { text: "1 gal nu-brite", skuId: "NUC-4291-08", qty: 1 },
        { text: "2 cans of the no rinse evap foam", skuId: "NUC-4171-75", qty: 2 },
      ],
    },
  },
  {
    id: "DAY-06",
    channel: "email",
    from: { name: "Meg Ostrander", email: "meg@tamarackelectric.example" },
    customerId: null,
    subject: "PO 10442 - Fairway office bldg",
    received: "2027-02-02T11:30",
    body: `Hi,

Please enter the below and send me a confirmation. Ship to our shop.

Qty	Unit	Description
800	FT	3/4" EMT
400	FT	1" EMT
100	EA	3/4" EMT couplings, set screw
75	EA	3/4" EMT connectors, set screw
25	EA	1" EMT connectors, set screw
2	BX	3/4" one hole straps
60	EA	4 sq box 2-1/8 deep
60	EA	4 sq blank cover

Meg Ostrander
Tamarack Electric LLC
Office 608-555-0133`,
    expected: {
      po: "10442",
      rush: false,
      lines: [
        { text: `800	FT	3/4" EMT`, skuId: "ALD-EMT-075", qty: 80 },
        { text: `400	FT	1" EMT`, skuId: "ALD-EMT-100", qty: 40 },
        { text: `100	EA	3/4" EMT couplings, set screw`, skuId: "RAC-2023", qty: 100 },
        { text: `75	EA	3/4" EMT connectors, set screw`, skuId: "RAC-2123", qty: 75 },
        { text: `25	EA	1" EMT connectors, set screw`, skuId: "RAC-2124", qty: 25 },
        { text: `2	BX	3/4" one hole straps`, skuId: "MIN-STR1H-075", qty: 2 },
        { text: "60	EA	4 sq box 2-1/8 deep", skuId: "RAC-232", qty: 60 },
        { text: "60	EA	4 sq blank cover", skuId: "RAC-752", qty: 60 },
      ],
    },
  },
  {
    id: "DAY-07",
    channel: "email",
    from: { name: "Vern Tackett", email: "vern.tackett56@mailhaven.example" },
    customerId: "C-1180",
    subject: "truck",
    received: "2027-07-06T20:14",
    body: `need to fill the truck back up after that hot spell

40/5 440v - 2
5 mfd - 1
contacters 2 pole 40 amp 24v - 2
ss2 float switches - 3
410 - 1 jug
foil tape - 4 rolls
liquid line dryers 3/8 sweat 8 cu in - 2
hard start kit - 1

no hurry on it
thanks vern`,
    expected: {
      rush: false,
      lines: [
        { text: "40/5 440v - 2", skuId: "PKD-TRCFD405", alsoAcceptable: ["PKD-TOCFD405"], qty: 2 },
        { text: "5 mfd - 1", skuId: "PKD-TOCF5", alsoAcceptable: ["PKD-TOC5"], qty: 1 },
        { text: "contacters 2 pole 40 amp 24v - 2", skuId: "PKD-C240A", qty: 2 },
        { text: "ss2 float switches - 3", skuId: "REC-SS2", qty: 3 },
        { text: "410 - 1 jug", skuId: "NRI-R410A-25", qty: 1 },
        { text: "foil tape - 4 rolls", skuId: "NSH-324A-2.5X60", qty: 4 },
        { text: "liquid line dryers 3/8 sweat 8 cu in - 2", skuId: "SPO-C-083-S", alsoAcceptable: ["EME-EK-083S"], qty: 2 },
        { text: "hard start kit - 1", skuId: "SUP-SPP6", alsoAcceptable: ["SUP-SPP5", "CSR-CSRU1"], qty: 1 },
      ],
    },
  },
  {
    id: "DAY-08",
    channel: "email",
    from: { name: "Arne Halden", email: "arne@haldendairy.example" },
    customerId: "C-1228",
    subject: "Re: calendars",
    received: "2027-03-02T16:37",
    body: `Thank you for dropping off the calendars, the one with the covered bridges is already up in the shop. We finally got dug out from last week. Lost the roof on the old machine shed but nobody was hurt and the cows never missed a milking. My brother says hello to the lady at will call.

Say, while I have you, would you set aside two A48 belts and one 3/4 solenoid valve, the ASCO with the 120 volt coil? Jodi will be through town Thursday and she can pick them up.

Hope your folks are all well.

Arne`,
    expected: {
      rush: false,
      needByDays: 2,
      lines: [
        { text: "two A48 belts", skuId: "GAT-A48", qty: 2 },
        { text: "one 3/4 solenoid valve, the ASCO with the 120 volt coil", skuId: "ASC-8210G095", qty: 1 },
      ],
    },
  },
  {
    id: "DAY-09",
    channel: "email",
    from: { name: "Renee Falk", email: "renee@falkpropertycare.example" },
    customerId: null,
    subject: "Website order request 3381",
    received: "2027-01-19T08:03",
    body: `Company: Falk Property Care
Contact: Renee Falk
Phone: 608-555-0117
Account number: none yet
Delivery method: Pickup
PO number:

Items requested:
honeywell T4 pro thermostat, qty 3
locking thermostat cover, qty 3
18/5 thermostat wire 1 roll
AA batteries, box of 24, qty 1

Comments: First time ordering from you. Do you take cards at the counter?`,
    expected: {
      rush: false,
      lines: [
        { text: "honeywell T4 pro thermostat, qty 3", skuId: "HON-TH4110U2005", alsoAcceptable: ["HON-TH4210U2002"], qty: 3 },
        { text: "locking thermostat cover, qty 3", skuId: "HON-TG511A1000", qty: 3 },
        { text: "18/5 thermostat wire 1 roll", skuId: "SWR-TSTAT-18-5-250", qty: 1 },
        { text: "AA batteries, box of 24, qty 1", skuId: "ENR-EN91", qty: 1 },
      ],
    },
  },
  {
    id: "DAY-10",
    channel: "text",
    from: { name: "6085550162", email: "6085550162@sms.example" },
    customerId: "C-1057",
    subject: "",
    received: "2027-01-26T07:18",
    body: `morning its Sam at Halloran Pike
need some stuff for the dentist office
10 1900 boxes
10 single gang mud rings 5/8
250 ft 12/2 MC
snap2its for the mc, say 25
and 6 of the 20a white duplex comercial grade
oh and a roll of super 33`,
    expected: {
      rush: false,
      lines: [
        { text: "10 1900 boxes", skuId: "RAC-192", alsoAcceptable: ["RAC-232"], qty: 10 },
        { text: "10 single gang mud rings 5/8", skuId: "RAC-768", qty: 10 },
        { text: "250 ft 12/2 MC", skuId: "SWR-MC-12-2-250", qty: 1 },
        { text: "snap2its for the mc, say 25", skuId: "ARL-38AST", qty: 25 },
        { text: "6 of the 20a white duplex comercial grade", skuId: "LEV-BR20-W", qty: 6 },
        { text: "a roll of super 33", skuId: "MMM-33SUPER-3-4X66FT", qty: 1 },
      ],
    },
  },
  {
    id: "DAY-11",
    channel: "email",
    from: { name: "Connie Tillery", email: "connie@tillerymachine.example" },
    customerId: "C-1141",
    subject: "PO 5513",
    received: "2027-02-16T09:44",
    body: `Good morning,

Bud needs the following, please use PO 5513.

(2) 6205-2RS bearings
(4) 6203-ZZ
(2) 1641-2RS
(4) R8-2RS
(3) B60 belts
(1) H x 7/8 bushing
(2) cans Brakleen, the non flammable

Can you get these here by Friday? UPS is fine.

Connie Tillery
Tillery Machine Works`,
    expected: {
      po: "5513",
      rush: false,
      needByDays: 3,
      lines: [
        { text: "(2) 6205-2RS bearings", skuId: "SKF-6205-2RSH", qty: 2 },
        { text: "(4) 6203-ZZ", skuId: "SKF-6203-2Z", qty: 4 },
        { text: "(2) 1641-2RS", skuId: "PER-1641-2RS", qty: 2 },
        { text: "(4) R8-2RS", skuId: "PER-R8-2RS", qty: 4 },
        { text: "(3) B60 belts", skuId: "GAT-B60", qty: 3 },
        { text: "(1) H x 7/8 bushing", skuId: "BRO-H-7-8", qty: 1 },
        { text: "(2) cans Brakleen, the non flammable", skuId: "CRC-05089", qty: 2 },
      ],
    },
  },
  {
    id: "DAY-12",
    channel: "email",
    from: { name: "Irene Cho", email: "irene.cho@wexlercontrols.example" },
    customerId: "C-1236",
    subject: "Portal upload BOM_2231_pump_panels.csv",
    received: "2027-03-09T13:20",
    body: `Uploaded by: irene.cho@wexlercontrols.example
Customer PO: WX-2231
File: BOM_2231_pump_panels.csv

item,qty,mfr,mpn,description
1,6,SCHNEIDER,LC1D18G7,CONTACTOR 18A 120V COIL
2,6,SCHNEIDER,LRD16,OVERLOAD 9-13A
3,3,SCHNEIDER,XB4BS8442,E-STOP 40MM
4,6,SCHNEIDER,XB4BA31,PB GREEN
5,12,IDEC,RH2B-UAC120V,RELAY DPDT 120V
6,12,IDEC,SH2B-05,SOCKET FOR ABOVE
7,3,SQUARE D,9070T100D1,CPT 100VA
8,3,BUSSMANN,JM60030-3CR,FUSE BLOCK CLASS J
9,9,BUSSMANN,LPJ-20SP,FUSE 20A CLASS J
10,3,PHOENIX CONTACT,2966171,RELAY MODULE 24VDC`,
    expected: {
      po: "WX-2231",
      rush: false,
      lines: [
        { text: "1,6,SCHNEIDER,LC1D18G7,CONTACTOR 18A 120V COIL", skuId: "SCH-LC1D18G7", qty: 6 },
        { text: "2,6,SCHNEIDER,LRD16,OVERLOAD 9-13A", skuId: "SCH-LRD16", qty: 6 },
        { text: "3,3,SCHNEIDER,XB4BS8442,E-STOP 40MM", skuId: "SCH-XB4BS8442", qty: 3 },
        { text: "4,6,SCHNEIDER,XB4BA31,PB GREEN", skuId: "SCH-XB4BA31", qty: 6 },
        { text: "5,12,IDEC,RH2B-UAC120V,RELAY DPDT 120V", skuId: "IDC-RH2B-UAC120V", qty: 12 },
        { text: "6,12,IDEC,SH2B-05,SOCKET FOR ABOVE", skuId: "IDC-SH2B-05", qty: 12 },
        { text: "7,3,SQUARE D,9070T100D1,CPT 100VA", skuId: "SQD-9070T100D1", qty: 3 },
        { text: "8,3,BUSSMANN,JM60030-3CR,FUSE BLOCK CLASS J", skuId: "BUS-JM60030-3CR", qty: 3 },
        { text: "9,9,BUSSMANN,LPJ-20SP,FUSE 20A CLASS J", skuId: "BUS-LPJ-20SP", qty: 9 },
        { text: "10,3,PHOENIX CONTACT,2966171,RELAY MODULE 24VDC", skuId: null, qty: 3 },
      ],
    },
  },
  {
    id: "DAY-13",
    channel: "email",
    from: { name: "Cole Ransom", email: "cole.ransom@marchbankbuilders.example" },
    customerId: "C-1197",
    subject: "Jobsite stuff",
    received: "2027-03-16T12:08",
    body: `need this for the trailer, can someone drop it off tomorrow

- 1 dz clear saftey glasses
- 4 boxes black nitrile gloves, large
- 200 ft 12/3 SO cord
- 4 twist lock plugs 20a 125v L5-20
- 4 of the connectors to match
- 2 boxes tapcons 1/4 x 1-3/4
- box of 9v batteries

Cole Ransom
Superintendent, Marchbank Builders
Sent from my iPhone`,
    expected: {
      rush: false,
      needByDays: 1,
      lines: [
        { text: "1 dz clear saftey glasses", skuId: "RAD-MR0110ID", qty: 12 },
        { text: "4 boxes black nitrile gloves, large", skuId: "SAS-66518", qty: 4 },
        { text: "200 ft 12/3 SO cord", skuId: "SWR-SOOW-12-3", qty: 200 },
        { text: "4 twist lock plugs 20a 125v L5-20", skuId: "HUB-HBL2311", qty: 4 },
        { text: "4 of the connectors to match", skuId: "HUB-HBL2313", qty: 4 },
        { text: "2 boxes tapcons 1/4 x 1-3/4", skuId: "TAP-HWH-14-134", qty: 2 },
        { text: "box of 9v batteries", skuId: "ENR-EN22", qty: 1 },
      ],
    },
  },
  {
    id: "DAY-14",
    channel: "email",
    from: { name: "Pat Moran", email: "pat@dunleithph.example" },
    customerId: "C-1204",
    subject: "boiler swap",
    received: "2027-01-05T17:02",
    body: `Got a boiler swap on Thursday, need these for it

3 - Taco 007s
4 - 3/4 sweat zone valves
1 - SR504 relay
1 - #30 Extrol
1 - 1156F
60 ft 3/4 type M
20 - 3/4 copper 90s
1 - pint Rectorseal #5

Pat Moran
Dunleith P&H`,
    expected: {
      rush: false,
      needByDays: 2,
      lines: [
        { text: "3 - Taco 007s", skuId: "TAC-007-F5", qty: 3 },
        { text: "4 - 3/4 sweat zone valves", skuId: "HON-V8043E1012", alsoAcceptable: ["HON-V8043F1036"], qty: 4 },
        { text: "1 - SR504 relay", skuId: null, qty: 1 },
        { text: "1 - #30 Extrol", skuId: "AMT-EX-30", qty: 1 },
        { text: "1 - 1156F", skuId: "WAT-1156F", qty: 1 },
        { text: "60 ft 3/4 type M", skuId: "MUE-CTM-34-10", qty: 6 },
        { text: "20 - 3/4 copper 90s", skuId: "MUE-CU90-34", qty: 20 },
        { text: "1 - pint Rectorseal #5", skuId: "REC-25431", qty: 1 },
      ],
    },
  },
  {
    id: "DAY-15",
    channel: "text",
    from: { name: "6085550175", email: "6085550175@sms.example" },
    customerId: "C-1096",
    subject: "",
    received: "2027-06-29T06:33",
    body: `Luis from Northcut. can you put these on thursdays truck, 1 jug 404a, paragon defrost clock 8145-20, 1 C-163-S drier, a 3/8 sweat sight glass and two 20 footers of 7/8 hard copper. thx`,
    expected: {
      rush: false,
      needByDays: 2,
      lines: [
        { text: "1 jug 404a", skuId: "NRI-R404A-24", qty: 1 },
        { text: "paragon defrost clock 8145-20", skuId: "PAR-8145-20", qty: 1 },
        { text: "1 C-163-S drier", skuId: "SPO-C-163-S", qty: 1 },
        { text: "a 3/8 sweat sight glass", skuId: "SPO-SA-13S", qty: 1 },
        { text: "two 20 footers of 7/8 hard copper", skuId: "MUE-CTACR-78-20", qty: 2 },
      ],
    },
  },
  {
    id: "DAY-16",
    channel: "email",
    from: { name: "Shawna Beck", email: "shawna@corbinlane.example" },
    customerId: "C-1165",
    subject: "apartment turns",
    received: "2027-05-04T14:26",
    body: `Hi there,

We have six units turning over this month and maintenance gave me this list:

• 12 smoke detectors, hardwired with the battery backup
• 6 combination smoke/CO alarms, hardwired
• 8 GFCI outlets, white, 15 amp
• 24 regular outlets, white (tamper resistant)
• 24 white outlet covers
• 12 white light switches, single pole
• 24 LED bulbs, 60 watt equivalent

Please bill as usual and let me know when I can send someone over.

Thank you!
Shawna Beck
Property Manager
Corbin Lane Properties`,
    expected: {
      rush: false,
      lines: [
        { text: "12 smoke detectors, hardwired with the battery backup", skuId: "BRK-9120B", qty: 12 },
        { text: "6 combination smoke/CO alarms, hardwired", skuId: "BRK-SC9120B", qty: 6 },
        { text: "8 GFCI outlets, white, 15 amp", skuId: "LEV-GFNT1-W", qty: 8 },
        { text: "24 regular outlets, white (tamper resistant)", skuId: "LEV-T5320-W", qty: 24 },
        { text: "24 white outlet covers", skuId: "LEV-80703-W", qty: 24 },
        { text: "12 white light switches, single pole", skuId: "LEV-1451-2W", qty: 12 },
        { text: "24 LED bulbs, 60 watt equivalent", skuId: "SAT-S11412", qty: 24 },
      ],
    },
  },
  {
    id: "DAY-17",
    channel: "pdf",
    from: { name: "Rosalind Pruitt", email: "rpruitt@pinehollowvillage.example" },
    customerId: "C-1267",
    subject: "Purchase order 27-0113",
    received: "2027-04-06T10:51",
    body: `VILLAGE OF PINE HOLLOW
DEPARTMENT OF PUBLIC WORKS                 PURCHASE ORDER NO. 27-0113
Tax exempt                                 DATE 4/6/27

DEPT  Water / Streets     REQ BY  S. Becker     DELIVER BY  4/16/27

QUANTITY   DESCRIPTION                                          ACCT
2 ea       Pressure switch, pump, 40-60 psi (Sq D 9013)         601-530
1 ea       Check valve 1" bronze swing, threaded                601-530
4 ea       Lamp, HPS 150 watt mogul, LU150/55                   101-431
2 ea       Photocontrol 120V stem mount                         101-431
2 ea       Time switch 24 hr 120V, Intermatic T101              101-431
1 ea       Safety switch 60A 600V 3P fused heavy duty NEMA 1    601-530
6 ea       Fuse 60A 600V RK5 time delay                         601-530

AUTHORIZED BY  R. Pruitt, Village Clerk`,
    expected: {
      po: "27-0113",
      rush: false,
      needByDays: 10,
      lines: [
        { text: "2 ea       Pressure switch, pump, 40-60 psi (Sq D 9013)", skuId: "SQD-9013FSG2J24", qty: 2 },
        { text: `1 ea       Check valve 1" bronze swing, threaded`, skuId: "NIB-T-413-B-1", qty: 1 },
        { text: "4 ea       Lamp, HPS 150 watt mogul, LU150/55", skuId: "SYL-LU150-55-ECO", qty: 4 },
        { text: "2 ea       Photocontrol 120V stem mount", skuId: "INT-K4121C", qty: 2 },
        { text: "2 ea       Time switch 24 hr 120V, Intermatic T101", skuId: "INT-T101", qty: 2 },
        { text: "1 ea       Safety switch 60A 600V 3P fused heavy duty NEMA 1", skuId: "SQD-H362", qty: 1 },
        { text: "6 ea       Fuse 60A 600V RK5 time delay", skuId: "BUS-FRS-R-60", qty: 6 },
      ],
    },
  },
  {
    id: "DAY-18",
    channel: "email",
    from: { name: "Tony Marek", email: "tony@harrowgatecold.example" },
    customerId: "C-1274",
    subject: "dock lights and a few others",
    received: "2027-04-20T08:29",
    body: `Morning,

Could you price these for the dock project. 12 of the 4 ft LED vapor tights, the kind where you can pick the color temp, and one T104 time clock. For stock I need two A419 temp controls, 3 rolls of 1/2 inch sealtite and a bag of the 11 inch black zip ties.

One more thing, do you carry heat trace? I am after 100 ft of the self regulating, 5 watt 120 volt.

Tony Marek
Harrowgate Cold Storage`,
    expected: {
      rush: false,
      lines: [
        { text: "12 of the 4 ft LED vapor tights, the kind where you can pick the color temp", skuId: "LIT-CSVT-L48-ALO3-MVOLT-SWW3-80CRI", qty: 12 },
        { text: "one T104 time clock", skuId: "INT-T104", qty: 1 },
        { text: "two A419 temp controls", skuId: "JCI-A419ABC-1C", qty: 2 },
        { text: "3 rolls of 1/2 inch sealtite", skuId: "ELF-LFMC-050-100", qty: 3 },
        { text: "a bag of the 11 inch black zip ties", skuId: "DOT-CT-11-50-BLK", qty: 1 },
        { text: "heat trace? I am after 100 ft of the self regulating, 5 watt 120 volt", skuId: null, qty: 100 },
      ],
    },
  },
  {
    id: "DAY-19",
    channel: "pdf",
    from: { name: "Kathy Leun", email: "kathy@moundridgequarry.example" },
    customerId: "C-1281",
    subject: "P.O. 3390",
    received: "2027-03-23T07:40",
    body: `MOUND RIDGE QUARRY                                 P.O. 3390
                                                   March 23, 2027
For: secondary plant, spring repairs

     5VX900 belts                                  4
     BX68 belts                                    6
     Pillow block bearing, 1-7/16 bore             2
     FRS-R-60 fuses                                10
     KTK-R-10 fuses                                20
     Sq D starter, size 1, open, 120V coil         1
     B19.5 heaters for same                        3

Need all of it here by 4/2. Deliver to the scale house. Drivers must
check in and wear a hard hat and vest.

K. Leun`,
    expected: {
      po: "3390",
      rush: false,
      needByDays: 10,
      lines: [
        { text: "5VX900 belts                                  4", skuId: "GAT-5VX900", qty: 4 },
        { text: "BX68 belts                                    6", skuId: "GAT-BX68", qty: 6 },
        { text: "Pillow block bearing, 1-7/16 bore             2", skuId: "FYH-UCP207-23", qty: 2 },
        { text: "FRS-R-60 fuses                                10", skuId: "BUS-FRS-R-60", qty: 10 },
        { text: "KTK-R-10 fuses                                20", skuId: "BUS-KTK-R-10", qty: 20 },
        { text: "Sq D starter, size 1, open, 120V coil         1", skuId: "SQD-8536SCO3V02S", qty: 1 },
        { text: "B19.5 heaters for same                        3", skuId: "SQD-B19.5", qty: 3 },
      ],
    },
  },
  {
    id: "DAY-20",
    channel: "email",
    from: { name: "Wes Hagemann", email: "wes@kpgrain.example" },
    customerId: "C-1158",
    subject: "north leg",
    received: "2027-06-08T11:11",
    body: `Elaine said to email you instead of calling.

The motor on the north leg is shot. Tag says 5 HP, 1750, frame 184T, 3 phase 230/460, totally enclosed. I need one of those.
While it's apart I want to change 2 of the pillow blocks, 1-3/16 shaft, and both belts, they are B85.
Also 1 box of #60 roller chain and a 30 amp disconnect, 3 pole 600 volt, no fuses, raintight.

Wheat will be coming in before long so I would like to have it all by the 18th.

Wes Hagemann
Kishwaukee Prairie Grain`,
    expected: {
      rush: false,
      needByDays: 10,
      lines: [
        { text: "5 HP, 1750, frame 184T, 3 phase 230/460, totally enclosed. I need one of those", skuId: "BAL-EM3615T", qty: 1 },
        { text: "2 of the pillow blocks, 1-3/16 shaft", skuId: "FYH-UCP206-19", qty: 2 },
        { text: "both belts, they are B85", skuId: "GAT-B85", qty: 2 },
        { text: "1 box of #60 roller chain", skuId: null, qty: 1 },
        { text: "a 30 amp disconnect, 3 pole 600 volt, no fuses, raintight", skuId: "SQD-HU361RB", qty: 1 },
      ],
    },
  },
  {
    id: "DAY-21",
    channel: "email",
    from: { name: "Nate A", email: "nate.abrams71@mailhaven.example" },
    customerId: "C-1172",
    subject: "marquee job",
    received: "2027-03-30T15:55",
    body: `Hi, writing from my home email, the office server is down. Could I get these for the marquee job

6x photocell, 120v stem mount
1x Intermatic T103
100' of 1/2" liquidtight
10x 1/2" straight liquidtight connectors
6x 1/2" 90 deg liquidtight connectors
1 bx toggle bolts 3/16 x 3
4x single gang weather proof box with 1/2" holes

Put it on our account same as always.

Nate Abrams
Ledgerock Signs`,
    expected: {
      rush: false,
      lines: [
        { text: "6x photocell, 120v stem mount", skuId: "INT-K4121C", qty: 6 },
        { text: "1x Intermatic T103", skuId: "INT-T103", qty: 1 },
        { text: `100' of 1/2" liquidtight`, skuId: "ELF-LFMC-050-100", qty: 1 },
        { text: `10x 1/2" straight liquidtight connectors`, skuId: "ARL-LT50", qty: 10 },
        { text: `6x 1/2" 90 deg liquidtight connectors`, skuId: "ARL-LT9050", qty: 6 },
        { text: "1 bx toggle bolts 3/16 x 3", skuId: "DOT-TB-316-3", qty: 1 },
        { text: `4x single gang weather proof box with 1/2" holes`, skuId: "HUB-5320-0", qty: 4 },
      ],
    },
  },
  {
    id: "DAY-22",
    channel: "pdf",
    from: { name: "Greg Sato", email: "gsato@yaharavalleymed.example" },
    customerId: "C-1126",
    subject: "Request for quote Q-2291",
    received: "2027-02-23T09:30",
    body: `YAHARA VALLEY MEDICAL CENTER
Facilities Services
REQUEST FOR QUOTE Q-2291                           February 23, 2027

Quote manufacturer and catalog number exactly as listed. No substitutions
will be accepted on any item.

A. Leviton 8300-W receptacle, hospital grade, white ............ 40 ea
B. Leviton 84003-40 duplex plate, stainless .................... 40 ea
C. Bussmann LPS-RK-30SP ........................................ 12 ea
D. Bussmann LPJ-60SP ........................................... 6 ea
E. Flanders pleated filter 24x24x2, MERV 13 .................... 10 cs
F. Lithonia exit LQM S W 3 R 120/277 EL N M6 ................... 8 ea
G. Johnson Controls A421ABC-02C ................................ 2 ea

State lead time for each item. Prices to be firm for 30 days.

Greg Sato, Facilities`,
    expected: {
      rush: false,
      noSubs: true,
      lines: [
        { text: "Leviton 8300-W receptacle, hospital grade, white ............ 40 ea", skuId: "LEV-8300-W", qty: 40 },
        { text: "Leviton 84003-40 duplex plate, stainless .................... 40 ea", skuId: "LEV-84003-40", qty: 40 },
        { text: "Bussmann LPS-RK-30SP ........................................ 12 ea", skuId: "BUS-LPS-RK-30SP", qty: 12 },
        { text: "Bussmann LPJ-60SP ........................................... 6 ea", skuId: "BUS-LPJ-60SP", qty: 6 },
        { text: "Flanders pleated filter 24x24x2, MERV 13 .................... 10 cs", skuId: "FLA-PL13-24242", qty: 10 },
        { text: "Lithonia exit LQM S W 3 R 120/277 EL N M6 ................... 8 ea", skuId: "LIT-LQM-S-W-3-R-120-277-EL-N-M6", qty: 8 },
        { text: "Johnson Controls A421ABC-02C ................................ 2 ea", skuId: "JCI-A421ABC-02C", qty: 2 },
      ],
    },
  },
  {
    id: "DAY-23",
    channel: "email",
    from: { name: "Anita Rourke", email: "anita.rourke@homepost.example" },
    customerId: null,
    subject: "Do you sell to homeowners?",
    received: "2027-04-13T21:47",
    body: `Hello, I am not a contractor, I hope that's alright. My neighbor said you sell to the public. My electrician is putting in an outlet for the car and fixing up the garage and he told me to buy the materials myself. He is coming Saturday morning. This is what he wrote down:

one 2 pole 50 amp breaker for Square D Homeline
45 feet of 6/3 romex
one 14-50 recepticle, flush mount
two outdoor rated GFCI outlets, 20 amp, white
two in-use weather covers for those

Can I just come in and pay by card?

Anita Rourke`,
    expected: {
      rush: false,
      needByDays: 4,
      lines: [
        { text: "one 2 pole 50 amp breaker for Square D Homeline", skuId: "SQD-HOM250", qty: 1 },
        { text: "45 feet of 6/3 romex", skuId: "SWR-NMB-6-3", qty: 45 },
        { text: "one 14-50 recepticle, flush mount", skuId: "LEV-279", qty: 1 },
        { text: "two outdoor rated GFCI outlets, 20 amp, white", skuId: "LEV-GFWT2-W", qty: 2 },
        { text: "two in-use weather covers for those", skuId: "TAY-MM420C", qty: 2 },
      ],
    },
  },
  {
    id: "DAY-24",
    channel: "email",
    from: { name: "Mei Tran", email: "mtran@larkmoorfoods.example" },
    customerId: "C-1134",
    subject: "PO 4500118273 / LINE 3",
    received: "2027-05-11T05:48",
    body: `LINE 3 IS DOWN - PLEASE EXPEDITE. OUR DRIVER CAN BE AT YOUR DOOR AS SOON AS IT IS PULLED.

PO 4500118273

MATERIAL   DESCRIPTION                                   QTY  UOM
70011824   BEARING,BALL,6308-2RS1,SKF                      2  EA
70013310   BEARING,FLANGE,4 BOLT,1 IN BORE,UCF205-16       4  EA
70020077   BELT,V,3VX560,GATES                             3  EA
70022519   CONTACTOR,IEC,3P,32A,120V COIL,LC1D32G7         1  EA
70022641   RELAY,OVERLOAD,23-32A,LRD32                     1  EA
70040118   CLEANER,ELECTRONIC,QD,CRC 05103                 6  CN

MEI TRAN
MAINTENANCE PLANNING
LARKMOOR FOODS`,
    expected: {
      po: "4500118273",
      rush: true,
      lines: [
        { text: "70011824   BEARING,BALL,6308-2RS1,SKF                      2  EA", skuId: "SKF-6308-2RS1", qty: 2 },
        { text: "70013310   BEARING,FLANGE,4 BOLT,1 IN BORE,UCF205-16       4  EA", skuId: "FYH-UCF205-16", qty: 4 },
        { text: "70020077   BELT,V,3VX560,GATES                             3  EA", skuId: "GAT-3VX560", qty: 3 },
        { text: "70022519   CONTACTOR,IEC,3P,32A,120V COIL,LC1D32G7         1  EA", skuId: "SCH-LC1D32G7", qty: 1 },
        { text: "70022641   RELAY,OVERLOAD,23-32A,LRD32                     1  EA", skuId: "SCH-LRD32", qty: 1 },
        { text: "70040118   CLEANER,ELECTRONIC,QD,CRC 05103                 6  CN", skuId: "CRC-05103", qty: 6 },
      ],
    },
  },
  {
    id: "DAY-25",
    channel: "email",
    from: { name: "Phil Nakamura", email: "pnakamura@caldermill.example" },
    customerId: "C-1298",
    subject: "Requisition 8841",
    received: "2027-06-01T10:05",
    body: `REQUISITION 8841
Submitted by: Phil Nakamura, Calder Mill Packaging
PO number: to follow
Needed by: 06/10/2027
Charge to: Corrugator 2

Line 1
  Item: Limit switch, Allen-Bradley 802T-AP
  Qty: 2 EA
Line 2
  Item: Motor 2 HP 1800 RPM 145T TEFC 230/460
  Qty: 1 EA
Line 3
  Item: Belt AX55
  Qty: 4 EA
Line 4
  Item: Sheave, variable pitch, Browning 1VP40 x 7/8
  Qty: 1 EA
Line 5
  Item: Phase monitor ICM450A
  Qty: 1 EA
Line 6
  Item: Loctite 242 blue, 10 ml
  Qty: 3 EA`,
    expected: {
      rush: false,
      needByDays: 9,
      lines: [
        { text: `Item: Limit switch, Allen-Bradley 802T-AP
  Qty: 2 EA`, skuId: null, qty: 2 },
        { text: `Item: Motor 2 HP 1800 RPM 145T TEFC 230/460
  Qty: 1 EA`, skuId: "BAL-EM3558T", qty: 1 },
        { text: `Item: Belt AX55
  Qty: 4 EA`, skuId: "GAT-AX55", qty: 4 },
        { text: `Item: Sheave, variable pitch, Browning 1VP40 x 7/8
  Qty: 1 EA`, skuId: "BRO-1VP40X7-8", qty: 1 },
        { text: `Item: Phase monitor ICM450A
  Qty: 1 EA`, skuId: "ICM-ICM450A", qty: 1 },
        { text: `Item: Loctite 242 blue, 10 ml
  Qty: 3 EA`, skuId: "LOC-24221", qty: 3 },
      ],
    },
  },
  {
    id: "DAY-26",
    channel: "email",
    from: { name: "Joyce Adair", email: "jadair@ferncliffsenior.example" },
    customerId: "C-1250",
    subject: "No heat in B wing",
    received: "2027-01-20T07:12",
    body: `Good morning,

We have no heat in the B wing and the residents are cold, so this is urgent. Our maintenance man Luther says he needs:

- a White Rodgers 50A55-843 circuit board
- a flame sensor, he says a universal is fine
- 2 hot surface igniters, universal
- one 40VA transformer, 120 to 24

Is there any way to have them delivered today? He is alone here and can't leave the building.

Joyce Adair
Ferncliff Senior Living`,
    expected: {
      rush: true,
      needByDays: 0,
      lines: [
        { text: "a White Rodgers 50A55-843 circuit board", skuId: "WRO-50A55-843", qty: 1 },
        { text: "a flame sensor, he says a universal is fine", skuId: "WRO-760-401", qty: 1 },
        { text: "2 hot surface igniters, universal", skuId: "WRO-21D64-2", qty: 2 },
        { text: "one 40VA transformer, 120 to 24", skuId: "HON-AT72D1683", alsoAcceptable: ["PKD-PF42440"], qty: 1 },
      ],
    },
  },
  {
    id: "DAY-27",
    channel: "email",
    from: { name: "Walt Embry", email: "walt@trinityhillchurch.example" },
    customerId: null,
    subject: "fire inspection items",
    received: "2027-02-25T19:30",
    body: `Hi, I look after the building at Trinity Hill Church. The fire inspector was through and gave us until March 15 to have some things fixed. I think this is what I need:

1) Exit signs that have the two lights on them, with battery, either color letters. We need 2.
2) Emergency lights, the two head kind for indoors. 3 of those.
3) Ballasts for 4 lamp F32T8 fixtures, qty 2.
4) One case of florescent bulbs for the same fixtures, F32T8, 4100K.
5) The LED tubes that you don't need a ballast for, 4 foot, 5000K. 30 of those.

Do you do anything on price for churches?

Walt Embry`,
    expected: {
      rush: false,
      needByDays: 18,
      lines: [
        { text: "Exit signs that have the two lights on them, with battery, either color letters. We need 2", skuId: "LIT-ECRG-RD-M6", qty: 2 },
        { text: "Emergency lights, the two head kind for indoors. 3 of those", skuId: "LIT-ELM2L-UVOLT-LTP-M12", qty: 3 },
        { text: "Ballasts for 4 lamp F32T8 fixtures, qty 2", skuId: "PHL-ICN-4P32-N", qty: 2 },
        { text: "One case of florescent bulbs for the same fixtures, F32T8, 4100K", skuId: "SYL-FO32-841-ECO", qty: 1 },
        { text: "The LED tubes that you don't need a ballast for, 4 foot, 5000K. 30 of those", skuId: "KEY-KT-LED15T8-48GC-850-D-G3", qty: 30 },
      ],
    },
  },
  {
    id: "DAY-28",
    channel: "email",
    from: { name: "Randy Brecken", email: "randy@breckenelectric.example" },
    customerId: null,
    subject: "200a service change",
    received: "2027-03-03T18:20",
    body: `Service change in Oak Hollow, need it all for Monday

QO142M200PC panel x1
QO120DF x4
QO115CAFI x6
200 amp meter socket, ringless x1
5/8 x 8 ground rods x2
acorn clamps x2
#4 bare stranded copper 25 ft
4/0 4/0 4/0 2/0 alum SER 40 ft

Randy
Brecken Electric`,
    expected: {
      rush: false,
      needByDays: 5,
      lines: [
        { text: "QO142M200PC panel x1", skuId: "SQD-QO142M200PC", qty: 1 },
        { text: "QO120DF x4", skuId: "SQD-QO120DF", qty: 4 },
        { text: "QO115CAFI x6", skuId: "SQD-QO115CAFI", qty: 6 },
        { text: "200 amp meter socket, ringless x1", skuId: null, qty: 1 },
        { text: "5/8 x 8 ground rods x2", skuId: null, qty: 2 },
        { text: "acorn clamps x2", skuId: null, qty: 2 },
        { text: "#4 bare stranded copper 25 ft", skuId: "SWR-BARE-4-STR", qty: 25 },
        { text: "4/0 4/0 4/0 2/0 alum SER 40 ft", skuId: "SWR-SER-4-0-4-0-4-0-2-0-AL", qty: 40 },
      ],
    },
  },
  {
    id: "DAY-29",
    channel: "text",
    from: { name: "6085550129", email: "6085550129@sms.example" },
    customerId: null,
    subject: "",
    received: "2027-05-19T09:41",
    body: `Hi this is Tasha with Blue Heron Heating. can I get a price on a heat pump change out
3/8 x 7/8 line set 50 ft
36x36 pad
60a non fused ac disconnect
3/4 whip
T6 pro heat pump stat
bi flow drier 3/8 sweat
just one of each`,
    expected: {
      rush: false,
      lines: [
        { text: "3/8 x 7/8 line set 50 ft", skuId: "MUE-LS-38-78-50", qty: 1 },
        { text: "36x36 pad", skuId: "DIV-UC3636-3", qty: 1 },
        { text: "60a non fused ac disconnect", skuId: "ETN-DPU222R", alsoAcceptable: ["SQD-QO200TR", "SQD-DU222RB"], qty: 1 },
        { text: "3/4 whip", skuId: "DIV-WHIP-075-6-8", qty: 1 },
        { text: "T6 pro heat pump stat", skuId: "HON-TH6320U2008", alsoAcceptable: ["HON-TH6320WF2003", "HON-TH6210U2001", "HON-TH6220U2000"], qty: 1 },
        { text: "bi flow drier 3/8 sweat", skuId: "EME-BFK-083S", qty: 1 },
      ],
    },
  },
  {
    id: "DAY-30",
    channel: "email",
    from: { name: "Curtis Boyle", email: "cboyle@stonegatevillageapts.example" },
    customerId: null,
    subject: "April supplies",
    received: "2027-03-29T09:02",
    body: `Hello,

Monthly order for Stonegate Village. Please deliver to the maintenance shop behind building 4 and put our PO SV-1190 on the ticket.

20x20x1 filters (3 cases)
April Aire 35 pads (12)
SS1 float switches (4)
flush 14-30 dryer outlets (5)
LED floods BR30, 65w equal (24)

Curtis Boyle
Maintenance Supervisor`,
    expected: {
      po: "SV-1190",
      rush: false,
      lines: [
        { text: "20x20x1 filters (3 cases)", skuId: "FLA-PL8-20201", alsoAcceptable: ["FLA-PL13-20201"], qty: 3 },
        { text: "April Aire 35 pads (12)", skuId: "APR-35", qty: 12 },
        { text: "SS1 float switches (4)", skuId: "REC-SS1", qty: 4 },
        { text: "flush 14-30 dryer outlets (5)", skuId: "LEV-278", qty: 5 },
        { text: "LED floods BR30, 65w equal (24)", skuId: "SAT-S9620", qty: 24 },
      ],
    },
  },
  {
    id: "DAY-31",
    channel: "email",
    from: { name: "Nadine at Greenway", email: "office@greenwayirrigation.example" },
    customerId: null,
    subject: "order for Gil",
    received: "2027-04-28T13:12",
    body: `Hi, Gil asked me to send this over to you. He would like to pick it up Friday morning around 7.

12-2 direct burial wire, the UF kind - 500 ft
3/4 PVC conduit - 200 ft
3/4 PVC 90s - 20
irrigation valves 3/4, Hunter PGV-075 - 6
clear PVC glue - 2 cans

Thank you,
Nadine
Greenway Irrigation & Lighting`,
    expected: {
      rush: false,
      needByDays: 2,
      lines: [
        { text: "12-2 direct burial wire, the UF kind - 500 ft", skuId: "SWR-UFB-12-2-250", qty: 2 },
        { text: "3/4 PVC conduit - 200 ft", skuId: "CTX-PVC40-075", qty: 20 },
        { text: "3/4 PVC 90s - 20", skuId: "CTX-EL90-PVC-075", qty: 20 },
        { text: "irrigation valves 3/4, Hunter PGV-075 - 6", skuId: null, qty: 6 },
        { text: "clear PVC glue - 2 cans", skuId: "OAT-31013", qty: 2 },
      ],
    },
  },
  {
    id: "DAY-32",
    channel: "email",
    from: { name: "Lena Marsh", email: "lmarsh@tririverhydronics.example" },
    customerId: null,
    subject: "PO 77318",
    received: "2027-02-11T08:55",
    body: `Please enter PO 77318 at the pricing from your quote last week.

UPS15-58FC, qty 4 @ $98.50 ea
V8043E1012, qty 10 @ $84.00 ea
Q340A1090, qty 6 @ $8.90 ea
L8148E1265, qty 2 @ $142.75 ea

Ship complete, UPS Ground. Please send an order acknowledgment with the ship date.

Lena Marsh
Purchasing
Tri-River Hydronics`,
    expected: {
      po: "77318",
      rush: false,
      lines: [
        { text: "UPS15-58FC, qty 4 @ $98.50 ea", skuId: "GRU-UPS15-58FRC", qty: 4, requestedPrice: 98.5 },
        { text: "V8043E1012, qty 10 @ $84.00 ea", skuId: "HON-V8043E1012", qty: 10, requestedPrice: 84 },
        { text: "Q340A1090, qty 6 @ $8.90 ea", skuId: "HON-Q340A1090", qty: 6, requestedPrice: 8.9 },
        { text: "L8148E1265, qty 2 @ $142.75 ea", skuId: "HON-L8148E1265", qty: 2, requestedPrice: 142.75 },
      ],
    },
  },
  {
    id: "DAY-33",
    channel: "email",
    from: { name: "Joel Strand", email: "jstrand@ironwoodmech.example" },
    customerId: null,
    subject: "hangers level 2",
    received: "2027-03-08T06:55",
    body: `Hanger material for level 2, PO IM-2207-14. Need it on the deck by end of day Wednesday.

deep strut 1-5/8 slotted: 20 sticks
3/8 all thread 10': 30
3/8 hex nuts: 4 boxes
3/8 spring nuts: 100
3/8 beam clamps: 60
3/8 drop ins: 2 boxes

Joel Strand
Ironwood Mechanical`,
    expected: {
      po: "IM-2207-14",
      rush: false,
      needByDays: 2,
      lines: [
        { text: "deep strut 1-5/8 slotted: 20 sticks", skuId: "BLI-B22SH-120GLV", qty: 20 },
        { text: "3/8 all thread 10': 30", skuId: "DOT-ATR-038-10", qty: 30 },
        { text: "3/8 hex nuts: 4 boxes", skuId: "DOT-HN-038", qty: 4 },
        { text: "3/8 spring nuts: 100", skuId: "BLI-N228ZN", qty: 100 },
        { text: "3/8 beam clamps: 60", skuId: "DOT-BC-038", qty: 60 },
        { text: "3/8 drop ins: 2 boxes", skuId: "RDH-RM-38", qty: 2 },
      ],
    },
  },
  {
    id: "DAY-34",
    channel: "email",
    from: { name: "Corey Hatch", email: "corey.hatch@mailhaven.example" },
    customerId: null,
    subject: "fluke",
    received: "2027-05-26T15:48",
    body: `Do you guys have a fluke 116 on the shelf and whats it run

Sent from my Galaxy`,
    expected: {
      rush: false,
      lines: [
        { text: "a fluke 116", skuId: "FLU-FLUKE-116", qty: 1 },
      ],
    },
  },
  {
    id: "DAY-35",
    channel: "pdf",
    from: { name: "Harold Quist", email: "hquist@cityofelkfork.example" },
    customerId: null,
    subject: "Quotation request, grit building",
    received: "2027-02-17T14:20",
    body: `CITY OF ELK FORK
WATER RESOURCE RECOVERY DIVISION

February 17, 2027

RE: Quotation request, spring overhaul of grit building

To whom it may concern:

The City of Elk Fork requests your written quotation for one (1) Baldor motor, 10 HP, 1800 RPM, 215T frame, TEFC, 230/460 volt three phase; six (6) Bussmann FNM-10 fuses; and two (2) ASCO solenoid valves, catalog number 8210G094.

All items are to be furnished as specified. The City will not accept substitutes or alternates.

Delivery to the treatment plant is required within three weeks of the date of this letter. The City is exempt from sales tax.

Sincerely,

Harold Quist
Superintendent`,
    expected: {
      rush: false,
      needByDays: 21,
      noSubs: true,
      lines: [
        { text: "one (1) Baldor motor, 10 HP, 1800 RPM, 215T frame, TEFC, 230/460 volt three phase", skuId: "BAL-EM3714T", qty: 1 },
        { text: "six (6) Bussmann FNM-10 fuses", skuId: "BUS-FNM-10", qty: 6 },
        { text: "two (2) ASCO solenoid valves, catalog number 8210G094", skuId: "ASC-8210G094", qty: 2 },
      ],
    },
  },
  {
    id: "DAY-36",
    channel: "pdf",
    from: { name: "Halvorsen Farms", email: "halvorsenfarms@mailhaven.example" },
    customerId: null,
    subject: "list off the shop wall",
    received: "2027-03-25T17:20",
    body: `HALVORSEN FARMS                      3/25

2     A42 belts
1     4L380 belt
4     sets trailer bearings L44649 / L44610
6     fustats 15 amp
2     hyd hoses 1/2 x 6 ft w/ ends

Dad will be in Sat. morning`,
    expected: {
      rush: false,
      needByDays: 2,
      lines: [
        { text: "2     A42 belts", skuId: "GAT-A42", qty: 2 },
        { text: "1     4L380 belt", skuId: "GAT-4L380", qty: 1 },
        { text: "4     sets trailer bearings L44649 / L44610", skuId: "TIM-SET4", qty: 4 },
        { text: "6     fustats 15 amp", skuId: "BUS-S-15", qty: 6 },
        { text: "2     hyd hoses 1/2 x 6 ft w/ ends", skuId: null, qty: 2 },
      ],
    },
  },
  {
    id: "DAY-37",
    channel: "email",
    from: { name: "Priscilla Dunn", email: "pdunn@meridianline.example" },
    customerId: null,
    subject: "Harlan Ave - release",
    received: "2027-04-14T16:05",
    body: `Submittals came back approved for the Harlan Ave office, so please order exactly what is listed. The engineer will not take substitutes on any of it.

TYPE   CATALOG NUMBER                      QTY
A      Lithonia CPANL 2X4 ALO6 SWW7 M2     24
B      Lithonia CPANL 2X2 ALO1 SWW7 M4     10
X      Lithonia EXRG EL M6                 6
OS     Leviton ODS10-IDW                   14
S      Leviton 1221-2W                     30

PO 30617. We need it on site a week from Friday.

Priscilla Dunn
Project Manager
Meridian Line Electric`,
    expected: {
      po: "30617",
      rush: false,
      needByDays: 9,
      noSubs: true,
      lines: [
        { text: "Lithonia CPANL 2X4 ALO6 SWW7 M2     24", skuId: "LIT-CPANL-2X4-ALO6-SWW7-M2", qty: 24 },
        { text: "Lithonia CPANL 2X2 ALO1 SWW7 M4     10", skuId: "LIT-CPANL-2X2-ALO1-SWW7-M4", qty: 10 },
        { text: "Lithonia EXRG EL M6                 6", skuId: "LIT-EXRG-EL-M6", qty: 6 },
        { text: "Leviton ODS10-IDW                   14", skuId: "LEV-ODS10-IDW", qty: 14 },
        { text: "Leviton 1221-2W                     30", skuId: "LEV-1221-2W", qty: 30 },
      ],
    },
  },
  {
    id: "DAY-38",
    channel: "email",
    from: { name: "Desmond Achterberg", email: "engineering@larkspurinn.example" },
    customerId: null,
    subject: "Larkspur Inn - a few items",
    received: "2027-05-25T10:30",
    body: `Good afternoon,

This is Desmond, chief engineer at the Larkspur Inn. Would you check whether you stock these and hold them for us if you do:

- four Sensi wifi thermostats
- two condensate pumps, 20 ft lift, with the safety switch
- three cases of 24 x 24 x 1 pleated filters
- two of the old round Honeywell thermostats, heat only, for the pool building

There is no rush on any of it. I can pay with the hotel card.

Best regards,
Desmond Achterberg`,
    expected: {
      rush: false,
      lines: [
        { text: "four Sensi wifi thermostats", skuId: "WRO-1F87U-42WF", qty: 4 },
        { text: "two condensate pumps, 20 ft lift, with the safety switch", skuId: "LGP-VCMA-20ULS", qty: 2 },
        { text: "three cases of 24 x 24 x 1 pleated filters", skuId: "FLA-PL8-24241", qty: 3 },
        { text: "two of the old round Honeywell thermostats, heat only", skuId: "HON-T87K1007", qty: 2 },
      ],
    },
  },
  {
    id: "DAY-39",
    channel: "email",
    from: { name: "Gus Fennimore", email: "gus@fennimoreplumbing.example" },
    customerId: null,
    subject: "gas line material",
    received: "2027-02-04T07:35",
    body: `Gas line at the pizza place, they are shut down till I get this piped so I need it ASAP please

84 ft 3/4 black pipe
10 - 3/4 black 90s
6 - 3/4 x 4" black nipples
2 - 3/4 gas cocks
3 - 3/4 x 1/2 black reducing couplings

call me when its ready 608-555-0154
Gus`,
    expected: {
      rush: true,
      lines: [
        { text: "84 ft 3/4 black pipe", skuId: "WRD-BI-P-075-21", qty: 4 },
        { text: "10 - 3/4 black 90s", skuId: "WRD-BI-90-075", qty: 10 },
        { text: `6 - 3/4 x 4" black nipples`, skuId: "WRD-BI-N-075-4", qty: 6 },
        { text: "2 - 3/4 gas cocks", skuId: "BLU-GBV075", qty: 2 },
        { text: "3 - 3/4 x 1/2 black reducing couplings", skuId: null, qty: 3 },
      ],
    },
  },
  {
    id: "DAY-40",
    channel: "email",
    from: { name: "Marisol Vega", email: "mvega.hvac@mailhaven.example" },
    customerId: null,
    subject: "Re: January counter specials",
    received: "2027-01-07T20:40",
    body: `Hi! I saw your flyer about the counter specials. I just went out on my own this month and I'm filling my first tool bag. Could you put one each of these in a box for me and tell me what I owe you?

Klein linemans, the 9 inch
pen style voltage tester
wire stripper for 10 to 18 gauge
step bit that goes up to 7/8
tube of the 15% brazing rod

I also have questions about setting up an account but I can ask those when I come in.

Marisol`,
    expected: {
      rush: false,
      lines: [
        { text: "Klein linemans, the 9 inch", skuId: "KLE-D213-9NE", qty: 1 },
        { text: "pen style voltage tester", skuId: "KLE-NCVT1P", qty: 1 },
        { text: "wire stripper for 10 to 18 gauge", skuId: "KLE-11055", qty: 1 },
        { text: "step bit that goes up to 7/8", skuId: "MIL-48-89-9204", qty: 1 },
        { text: "tube of the 15% brazing rod", skuId: "HAR-15620F1", qty: 1 },
      ],
    },
  },
  {
    id: "HARD-01",
    channel: "pdf",
    from: { name: "MFP-2", email: "scans@dorseymech.example" },
    customerId: "C-1042",
    subject: "Scanned document",
    received: "2027-07-13T11:02",
    body: `DORSEY MECHANlCAL             0RDER SHEET                pg 1 of l
Date 7/l3/27        Called by  M.D.          P.O. 8814
______________________________________________________________
 QTY     lTEM
  6      CAP  5O/5  44OV  R0UND   TRCFD5O5
  l0     C0NTACT0R  3P 4OA  24V   C34OA
  4 cs   l6x25xl  PLEATED  MERV 8
  2      R-454B   2O lb
  l2     FL0AT SW  SSl  lN LlNE
  5      LlNE SET  3/8 x 3/4 x 5O
______________________________________________________________
 wlll call Thurs                     M Dorsey`,
    expected: {
      po: "8814",
      rush: false,
      needByDays: 2,
      lines: [
        { text: "6      CAP  5O/5  44OV  R0UND   TRCFD5O5", skuId: "PKD-TRCFD505", qty: 6 },
        { text: "l0     C0NTACT0R  3P 4OA  24V   C34OA", skuId: "PKD-C340A", qty: 10 },
        { text: "4 cs   l6x25xl  PLEATED  MERV 8", skuId: "FLA-PL8-16251", qty: 4 },
        { text: "2      R-454B   2O lb", skuId: "CHE-R454B-20", qty: 2 },
        { text: "l2     FL0AT SW  SSl  lN LlNE", skuId: "REC-SS1", qty: 12 },
        { text: "5      LlNE SET  3/8 x 3/4 x 5O", skuId: "MUE-LS-38-34-50", qty: 5 },
      ],
    },
  },
  {
    id: "HARD-02",
    channel: "email",
    from: { name: "Voicemail", email: "voicemail@counterphones.example" },
    customerId: "C-1281",
    subject: "New voicemail from (608) 555-0190 (0:48)",
    received: "2027-05-05T06:52",
    body: `You have a new voicemail in mailbox 200.
Transcript, may contain errors:

"Yeah hey it's Jim Stroud out at the quarry Mound Ridge uh our secondary crusher is down and I'm in a bind I need some stuff right away today. I need two bee seventy five belts uh one pillow block inch and a half shaft and then six of the hundred amp six hundred volt fuses the F R S R kind oh and a couple cans of W D forty. My guy is leaving here in about ten minutes so if you could have it on the counter that'd be great thanks bye."

Reply to this message is not monitored.`,
    expected: {
      rush: true,
      needByDays: 0,
      lines: [
        { text: "two bee seventy five belts", skuId: "GAT-B75", qty: 2 },
        { text: "one pillow block inch and a half shaft", skuId: "FYH-UCP208-24", qty: 1 },
        { text: "six of the hundred amp six hundred volt fuses the F R S R kind", skuId: "BUS-FRS-R-100", qty: 6 },
        { text: "a couple cans of W D forty", skuId: "WDF-490057", qty: 2 },
      ],
    },
  },
  {
    id: "HARD-03",
    channel: "email",
    from: { name: "Rob Sandoval", email: "rob@rselectricwi.example" },
    customerId: null,
    subject: "ashby st - see changes",
    received: "2027-03-10T14:37",
    body: `Need the following for Ashby St

1/2 EMT - 20 sticks
1/2 compression connectors - 40
1/2 compression couplings - 20
4" square boxes, deep - 10
blank covers for the boxes - 10
12/2 MC - 2 rolls
red wirenuts - 1 box

**CHANGES** inspector was just here. He wants 3/4 so make the pipe, the connectors and the couplings all 3/4, same counts. Boxes should be 14 and covers 14. And skip the MC, we found two rolls in the van.

Thx
Rob Sandoval
R&S Electric`,
    expected: {
      rush: false,
      lines: [
        { text: "1/2 EMT - 20 sticks", skuId: "ALD-EMT-075", qty: 20 },
        { text: "1/2 compression connectors - 40", skuId: "RAC-2903RT", qty: 40 },
        { text: "1/2 compression couplings - 20", skuId: "RAC-2923RT", qty: 20 },
        { text: `4" square boxes, deep - 10`, skuId: "RAC-232", qty: 14 },
        { text: "blank covers for the boxes - 10", skuId: "RAC-752", qty: 14 },
        { text: "red wirenuts - 1 box", skuId: "IDL-30-076", alsoAcceptable: ["IDL-30-452"], qty: 1 },
      ],
    },
  },
  {
    id: "HARD-04",
    channel: "email",
    from: { name: "Dunmore Plastics Purchasing", email: "purchasing@dunmoreplastics.example" },
    customerId: null,
    subject: "please cross these",
    received: "2027-02-18T10:22",
    body: `Our other supplier closed their counter here in town. These are the numbers they sold us. Please cross them to what you carry where you have a true equal, and if you don't have one just leave it off and tell me.

QTY   THEIR NUMBER
10    Littelfuse FLSR 30
6     Littelfuse LLNRK 60
12    Littelfuse JTD 30
3     Littelfuse JTD 45
10    Unistrut P1000T, 10 ft, pre-galv
50    Unistrut P1008 nuts, 3/8
4     NTN 6208LLU
1     Siemens HNF361R disconnect

Joanne
Dunmore Plastics`,
    expected: {
      rush: false,
      lines: [
        { text: "10    Littelfuse FLSR 30", skuId: "BUS-FRS-R-30", qty: 10 },
        { text: "6     Littelfuse LLNRK 60", skuId: "BUS-LPN-RK-60SP", qty: 6 },
        { text: "12    Littelfuse JTD 30", skuId: "BUS-LPJ-30SP", qty: 12 },
        { text: "3     Littelfuse JTD 45", skuId: null, qty: 3 },
        { text: "10    Unistrut P1000T, 10 ft, pre-galv", skuId: "BLI-B22SH-120GLV", qty: 10 },
        { text: "50    Unistrut P1008 nuts, 3/8", skuId: "BLI-N228ZN", qty: 50 },
        { text: "4     NTN 6208LLU", skuId: "SKF-6208-2RS1", qty: 4 },
        { text: "1     Siemens HNF361R disconnect", skuId: "SQD-HU361RB", qty: 1 },
      ],
    },
  },
  {
    id: "HARD-05",
    channel: "email",
    from: { name: "Kip Vandermoor", email: "kip@vandermoorelectric.example" },
    customerId: "C-1243",
    subject: "Townhomes bldg C",
    received: "2027-04-01T07:26",
    body: `Townhomes bldg C, 8 units, all Siemens. The panels are on site already. For EACH unit I need

6 - QA120AFCN
2 - Q120DFN
1 - Q250
3 smokes, hardwired, and 1 combo smoke/co
5 gfci 20a tamper resistant white

And for the whole building, not per unit, 2 rolls of 10/3 romex.

Kip`,
    expected: {
      rush: false,
      lines: [
        { text: "6 - QA120AFCN", skuId: "SIE-QA120AFCN", qty: 48 },
        { text: "2 - Q120DFN", skuId: "SIE-Q120DFN", qty: 16 },
        { text: "1 - Q250", skuId: "SIE-Q250", qty: 8 },
        { text: "3 smokes, hardwired", skuId: "BRK-9120B", qty: 24 },
        { text: "1 combo smoke/co", skuId: "BRK-SC9120B", qty: 8 },
        { text: "5 gfci 20a tamper resistant white", skuId: "LEV-GFTR2-W", qty: 40 },
        { text: "2 rolls of 10/3 romex", skuId: "SWR-NMB-10-3-250", qty: 2 },
      ],
    },
  },
  {
    id: "HARD-06",
    channel: "email",
    from: { name: "Truman Oakes", email: "oakes.homerepair@mailhaven.example" },
    customerId: null,
    subject: "do you have any of this",
    received: "2027-01-28T12:44",
    body: `The big box store was out of half my list. Do you have the rest? The ones with an x I already got.

[x] 2 tubes white caulk
[ ] 2 coils 1/2" red PEX, 100 ft
[ ] 10 sharkbite couplings 1/2"
[x] toilet flapper
[ ] 1 wax ring
[ ] 6 copper couplings 3/4
[ ] 2 threaded ball valves 3/4, full port
[ ] 1 thermocoupler 36"

Truman Oakes
Oakes Home Repair`,
    expected: {
      rush: false,
      lines: [
        { text: `2 coils 1/2" red PEX, 100 ft`, skuId: null, qty: 2 },
        { text: `10 sharkbite couplings 1/2"`, skuId: null, qty: 10 },
        { text: "1 wax ring", skuId: null, qty: 1 },
        { text: "6 copper couplings 3/4", skuId: "MUE-CUC-34", qty: 6 },
        { text: "2 threaded ball valves 3/4, full port", skuId: "APO-77C-104-01", qty: 2 },
        { text: `1 thermocoupler 36"`, skuId: "HON-Q340A1090", alsoAcceptable: ["ROB-1980-036"], qty: 1 },
      ],
    },
  },
  {
    id: "HARD-07",
    channel: "text",
    from: { name: "6085550187", email: "6085550187@sms.example" },
    customerId: "C-1096",
    subject: "",
    received: "2027-07-20T16:58",
    body: `Buenas tardes soy Beto de Northcut. Ocupo para mañana 2 botes de 448, un filtro secador de 3/8 soldable de los de 16, un control Ranco electronico, 3 capacitores de 10, un rollo de cobre suave de 1/2 y una botella de burbujas para buscar fugas. Paso como a las 7. Gracias`,
    expected: {
      rush: false,
      needByDays: 1,
      lines: [
        { text: "2 botes de 448", skuId: "NRI-R448A-25", qty: 2 },
        { text: "un filtro secador de 3/8 soldable de los de 16", skuId: "SPO-C-163-S", alsoAcceptable: ["EME-EK-163S"], qty: 1 },
        { text: "un control Ranco electronico", skuId: "RAN-ETC-111000-000", qty: 1 },
        { text: "3 capacitores de 10", skuId: "PKD-TOCF10", qty: 3 },
        { text: "un rollo de cobre suave de 1/2", skuId: "MUE-ACR-12-50", qty: 1 },
        { text: "una botella de burbujas para buscar fugas", skuId: "NUC-4182-24", qty: 1 },
      ],
    },
  },
  {
    id: "HARD-08",
    channel: "email",
    from: { name: "Jenna Stahl", email: "jstahl@pellworthelectric.example" },
    customerId: "C-1063",
    subject: "2 orders",
    received: "2027-03-17T07:58",
    body: `Hi, two things this morning.

1) Elm St Dental. Deliver to the site tomorrow please.
   3 QO120GFI
   2 QO330
   100 ft 10/4 SO cord
   2 L6-30 plugs, 2 L6-30 connectors

2) For our shop. No hurry, we'll pick it up.
   4 QO120GFI
   1 qt yellow 77

One PO for both, 22187.

Jenna Stahl
Pellworth Electric`,
    expected: {
      po: "22187",
      rush: false,
      needByDays: 1,
      lines: [
        { text: "3 QO120GFI", skuId: "SQD-QO120GFI", qty: 3 },
        { text: "2 QO330", skuId: "SQD-QO330", qty: 2 },
        { text: "100 ft 10/4 SO cord", skuId: "SWR-SOOW-10-4", qty: 100 },
        { text: "2 L6-30 plugs", skuId: "HUB-HBL2621", qty: 2 },
        { text: "2 L6-30 connectors", skuId: "HUB-HBL2623", qty: 2 },
        { text: "4 QO120GFI", skuId: "SQD-QO120GFI", qty: 4 },
        { text: "1 qt yellow 77", skuId: "IDL-31-358", qty: 1 },
      ],
    },
  },
  {
    id: "HARD-09",
    channel: "email",
    from: { name: "Toby Corrigan", email: "estimating@corriganelectric.example" },
    customerId: null,
    subject: "Quote request form",
    received: "2027-02-24T13:15",
    body: `Name: Toby Corrigan
Company: Corrigan Electric
I am a: Contractor
Message: Bidding a small warehouse fit out and don't have counts yet. Can you give me unit pricing on the following

GE THQL2130
Cutler Hammer CH240
Hubbell HBL2711 plug
2" rigid conduit
8x8x4 screw cover box, painted steel`,
    expected: {
      rush: false,
      lines: [
        { text: "GE THQL2130", skuId: "GEI-THQL2130", qty: 1 },
        { text: "Cutler Hammer CH240", skuId: "ETN-CH240", qty: 1 },
        { text: "Hubbell HBL2711 plug", skuId: "HUB-HBL2711", qty: 1 },
        { text: `2" rigid conduit`, skuId: "WHT-RMC-200", qty: 1 },
        { text: "8x8x4 screw cover box, painted steel", skuId: "HOF-ASE8X8X4", qty: 1 },
      ],
    },
  },
  {
    id: "HARD-10",
    channel: "email",
    from: { name: "Dean Whitcomb", email: "dean@riversideelectric.example" },
    customerId: null,
    subject: "wire for the pole barn",
    received: "2027-06-10T17:31",
    body: `Wire for the pole barn and the feeder. I know you sell some of this by the roll so round up if you have to.

#12 THHN stranded black: 1200 ft
same in white: 1200 ft
same in green: 700 ft
12/2 MC: 600 ft
3/4 liquid tite: 350 ft
4/0 THHN black: 130 ft

Dean Whitcomb
Riverside Electric`,
    expected: {
      rush: false,
      lines: [
        { text: "#12 THHN stranded black: 1200 ft", skuId: "SWR-THHN-12-STR-BLK-500", qty: 3 },
        { text: "same in white: 1200 ft", skuId: "SWR-THHN-12-STR-WHT-500", qty: 3 },
        { text: "same in green: 700 ft", skuId: "SWR-THHN-12-STR-GRN-500", qty: 2 },
        { text: "12/2 MC: 600 ft", skuId: "SWR-MC-12-2-250", qty: 3 },
        { text: "3/4 liquid tite: 350 ft", skuId: "ELF-LFMC-075-100", qty: 4 },
        { text: "4/0 THHN black: 130 ft", skuId: "SWR-THHN-4-0-STR-BLK", qty: 130 },
      ],
    },
  },
  {
    id: "HARD-11",
    channel: "email",
    from: { name: "Gary L", email: "glindqvist@mailhaven.example" },
    customerId: "C-1071",
    subject: "can you do these numbers",
    received: "2027-01-14T06:12",
    body: `Sending this from the truck. The other guys gave me these prices, can you do the same? If yes I'll send a PO over.

12/2 romex, 2000 ft at .38 a foot
3/4 EMT, 1000 ft at 62.00 per hundred ft
#12 THHN black stranded, 2500 ft at 145.00/M
40 QO120 at 6.85
1/2" one hole straps, 5 boxes at 9.00 a box

Gary Lindqvist
Pellwood Electric`,
    expected: {
      rush: false,
      lines: [
        { text: "12/2 romex, 2000 ft at .38 a foot", skuId: "SWR-NMB-12-2-250", qty: 8, requestedPrice: 95 },
        { text: "3/4 EMT, 1000 ft at 62.00 per hundred ft", skuId: "ALD-EMT-075", qty: 100, requestedPrice: 6.2 },
        { text: "#12 THHN black stranded, 2500 ft at 145.00/M", skuId: "SWR-THHN-12-STR-BLK-500", qty: 5, requestedPrice: 72.5 },
        { text: "40 QO120 at 6.85", skuId: "SQD-QO120", qty: 40, requestedPrice: 6.85 },
        { text: `1/2" one hole straps, 5 boxes at 9.00 a box`, skuId: "MIN-STR1H-050", qty: 5, requestedPrice: 9 },
      ],
    },
  },
  {
    id: "HARD-12",
    channel: "pdf",
    from: { name: "B. Lund", email: "blund@lundandsonelectric.example" },
    customerId: null,
    subject: "list",
    received: "2027-05-10T07:05",
    body: `[1 page, handwritten]

Lund & Son                for Weds

 10     2" PVC  sch 40
  4     "    "   90s
  4     "    "   male adptrs
  1 rl  #10 THHN str  BLK
  1 rl   "    "   "   RED
  1 rl   "    "   "   GRN

                     B. Lund`,
    expected: {
      rush: false,
      needByDays: 2,
      lines: [
        { text: `10     2" PVC  sch 40`, skuId: "CTX-PVC40-200", qty: 10 },
        { text: `4     "    "   90s`, skuId: "CTX-EL90-PVC-200", qty: 4 },
        { text: `4     "    "   male adptrs`, skuId: "CAR-E943J", qty: 4 },
        { text: "1 rl  #10 THHN str  BLK", skuId: "SWR-THHN-10-STR-BLK-500", qty: 1 },
        { text: `1 rl   "    "   "   RED`, skuId: "SWR-THHN-10-STR-RED-500", qty: 1 },
        { text: `1 rl   "    "   "   GRN`, skuId: "SWR-THHN-10-STR-GRN-500", qty: 1 },
      ],
    },
  },
  {
    id: "HARD-13",
    channel: "email",
    from: { name: "Priya Raman", email: "priya.raman@kettleridge.example" },
    customerId: "C-1088",
    subject: "repeat of February order w/ changes",
    received: "2027-06-17T13:03",
    body: `Same as our February order below, except we need 4 of the driers this time, not 2, and leave off the thermostats, the owner bought his own. Also add two jugs of 454B. New PO is 27-0533.

Priya Raman
Kettleridge Mechanical

> PO 27-0402     shipped 2/11/27
> 6   C230A  CONTACTOR 2P 30A 24V
> 6   TRCFD455  CAP 45/5 440V
> 2   EK-083S  DRIER 3/8
> 4   TH6320U2008  T6 PRO HP
> 3   DTK113B  TRAP KIT`,
    expected: {
      po: "27-0533",
      rush: false,
      lines: [
        { text: "6   C230A  CONTACTOR 2P 30A 24V", skuId: "PKD-C230A", qty: 6 },
        { text: "6   TRCFD455  CAP 45/5 440V", skuId: "PKD-TRCFD455", qty: 6 },
        { text: "2   EK-083S  DRIER 3/8", skuId: "EME-EK-083S", qty: 4 },
        { text: "3   DTK113B  TRAP KIT", skuId: "DIV-DTK113B", qty: 3 },
        { text: "two jugs of 454B", skuId: "CHE-R454B-20", qty: 2 },
      ],
    },
  },
  {
    id: "HARD-14",
    channel: "email",
    from: { name: "Colleen Byrd", email: "colleen@byrdandsons.example" },
    customerId: null,
    subject: "match this?",
    received: "2027-03-24T15:11",
    body: `Can you match this? Got it from the other house yesterday but you're closer and I'd rather buy from you.

Colleen

QUOTATION 1180442                           VALID 10 DAYS
LN   QTY  CATALOG NO     DESCRIPTION              NET PRICE  PER
001   12  GFTR2-W        20A GFCI TR WHITE            17.95   E
002  100  80401-NW       1G DECORA PLATE WHT          62.00   C
003   50  T5825-W        20A DECORA TR DUPLEX          4.85   E
004   10  DVCL-153P-WH   DIVA LED DIMMER              24.10   E`,
    expected: {
      rush: false,
      lines: [
        { text: "12  GFTR2-W        20A GFCI TR WHITE            17.95   E", skuId: "LEV-GFTR2-W", qty: 12, requestedPrice: 17.95 },
        { text: "100  80401-NW       1G DECORA PLATE WHT          62.00   C", skuId: "LEV-80401-NW", qty: 100, requestedPrice: 0.62 },
        { text: "50  T5825-W        20A DECORA TR DUPLEX          4.85   E", skuId: "LEV-T5825-W", qty: 50, requestedPrice: 4.85 },
        { text: "10  DVCL-153P-WH   DIVA LED DIMMER              24.10   E", skuId: "LUT-DVCL-153P-WH", qty: 10, requestedPrice: 24.1 },
      ],
    },
  },
  {
    id: "HARD-15",
    channel: "text",
    from: { name: "6085550113", email: "6085550113@sms.example" },
    customerId: null,
    subject: "",
    received: "2027-06-03T10:47",
    body: `Rosa at Polar Bay Mechanical. whats your price this week on these
XP40, need 3
1 MO99
2 jugs puron
4 R32
and a drum of R-123`,
    expected: {
      rush: false,
      lines: [
        { text: "XP40, need 3", skuId: "CHE-R449A-25", qty: 3 },
        { text: "1 MO99", skuId: "CHE-R438A-25", qty: 1 },
        { text: "2 jugs puron", skuId: "NRI-R410A-25", qty: 2 },
        { text: "4 R32", skuId: "NRI-R32-20", qty: 4 },
        { text: "a drum of R-123", skuId: null, qty: 1 },
      ],
    },
  },
  {
    id: "HARD-16",
    channel: "email",
    from: { name: "Bud Tillery", email: "bud@tillerymachine.example" },
    customerId: "C-1141",
    subject: "bearings",
    received: "2027-04-22T07:09",
    body: `connies out today so your stuck with me. big lathe is down need these quick as you can

fafnir 204PP x2
NSK 6206DDU x2
NTN UCP205-100D1 x1
NTN 6205ZZ x3
FAG 6309 open x1

bud`,
    expected: {
      rush: true,
      lines: [
        { text: "fafnir 204PP x2", skuId: "SKF-6204-2RSH", qty: 2 },
        { text: "NSK 6206DDU x2", skuId: "SKF-6206-2RS1", qty: 2 },
        { text: "NTN UCP205-100D1 x1", skuId: "FYH-UCP205-16", qty: 1 },
        { text: "NTN 6205ZZ x3", skuId: "SKF-6205-2Z", qty: 3 },
        { text: "FAG 6309 open x1", skuId: null, qty: 1 },
      ],
    },
  },
  {
    id: "HARD-17",
    channel: "email",
    from: { name: "Caleb", email: "caleb@brightlineelectric.example" },
    customerId: null,
    subject: "Website chat transcript",
    received: "2027-02-10T08:31",
    body: `Website chat
Visitor: Caleb, Bright Line Electric
Started: 8:26 AM

Caleb: Hi I'm the new guy at Bright Line, Tom gave me a list but I don't know what half of it is called sorry
Caleb: 2 of the gray plastic boxes that are 6 by 6 by 4 with a screw on lid
Caleb: a box of the see through lever connectors that take 3 wires
Caleb: 10 of the spring nuts that go in strut, for 3/8 rod
Caleb: and 3 of the blue boxes you put in after the drywall is up, the ones for two switches
Caleb: he said you'd know
Auto reply: Thanks for chatting with us! Everyone at the counter is helping other customers. We will get back to you shortly.`,
    expected: {
      rush: false,
      lines: [
        { text: "2 of the gray plastic boxes that are 6 by 6 by 4 with a screw on lid", skuId: "CAR-E987R", qty: 2 },
        { text: "a box of the see through lever connectors that take 3 wires", skuId: "WAG-221-413", qty: 1 },
        { text: "10 of the spring nuts that go in strut, for 3/8 rod", skuId: "BLI-N228ZN", qty: 10 },
        { text: "3 of the blue boxes you put in after the drywall is up, the ones for two switches", skuId: "CAR-B225R", qty: 3 },
      ],
    },
  },
  {
    id: "HARD-18",
    channel: "pdf",
    from: { name: "Basswood Electric", email: "takeoff@basswoodelectric.example" },
    customerId: null,
    subject: "Hollis Building take-off, rough in",
    received: "2027-01-21T16:40",
    body: `BASSWOOD ELECTRIC
HOLLIS BUILDING - ROUGH IN MATERIAL BY FLOOR

                                      1ST    2ND    3RD
4-11/16 sq box, 2-1/8 deep             24     30     30
4" octagon box, 2-1/8 deep             12     16     16
Duplex 20A comm grade, ivory           18     22     22
12/3 MC cable, feet                   500    750    750
LED strip 4 ft, selectable             12     16     16

Please quote the total for all three floors, delivered in one drop.`,
    expected: {
      rush: false,
      lines: [
        { text: "4-11/16 sq box, 2-1/8 deep             24     30     30", skuId: "RAC-257", qty: 84 },
        { text: `4" octagon box, 2-1/8 deep             12     16     16`, skuId: "RAC-167", qty: 44 },
        { text: "Duplex 20A comm grade, ivory           18     22     22", skuId: "LEV-BR20-I", qty: 62 },
        { text: "12/3 MC cable, feet                   500    750    750", skuId: "SWR-MC-12-3-250", qty: 8 },
        { text: "LED strip 4 ft, selectable             12     16     16", skuId: "LIT-CSS-L48-ALO3-MVOLT-SWW3-80CRI", qty: 44 },
      ],
    },
  },
  {
    id: "HARD-19",
    channel: "email",
    from: { name: "Ramiro Fuentes", email: "ramiro@lineavivaelectric.example" },
    customerId: null,
    subject: "lista de material",
    received: "2027-06-23T14:19",
    body: `Buenas tardes, me dijo Ron que les mandara la lista por aqui

Cant.     Material
10 pzas   tubo EMT de 1 1/4
6 pzas    conector de 1 1/4 set screw
15 pzas   caja 4x4 honda con su tapa ciega
2 rollos  cable 14 blanco stranded
1 caja    wire nuts amarillos

lo ocupamos para el viernes, yo paso por el material

Ramiro
Linea Viva Electric`,
    expected: {
      rush: false,
      needByDays: 2,
      lines: [
        { text: "10 pzas   tubo EMT de 1 1/4", skuId: "ALD-EMT-125", qty: 10 },
        { text: "6 pzas    conector de 1 1/4 set screw", skuId: "RAC-2125", qty: 6 },
        { text: "15 pzas   caja 4x4 honda", skuId: "RAC-232", qty: 15 },
        { text: "con su tapa ciega", skuId: "RAC-752", qty: 15 },
        { text: "2 rollos  cable 14 blanco stranded", skuId: "SWR-THHN-14-STR-WHT-500", qty: 2 },
        { text: "1 caja    wire nuts amarillos", skuId: "IDL-30-074", qty: 1 },
      ],
    },
  },
  {
    id: "HARD-20",
    channel: "email",
    from: { name: "Marcus Hill", email: "marcus@corbinlane.example" },
    customerId: "C-1165",
    subject: "FW: Your order 448120 has shipped",
    received: "2027-04-27T09:15",
    body: `Hi, can you send me a copy of the packing slip for the order below? Our office lost it and they need it to pay the invoice. Nothing new to order right now.

Thanks
Marcus Hill
Corbin Lane Properties

From: Order Desk
Sent: Thursday, April 22, 2027 3:31 PM
To: Marcus Hill
Subject: Your order 448120 has shipped

6    TH1110D2009 thermostat
2    FC100A1037 filter 20x25x4
12   9120B smoke alarm
1    TG511A1000 thermostat guard

Thank you for your business.`,
    expected: {
      rush: false,
      lines: [],
    },
  },
];
