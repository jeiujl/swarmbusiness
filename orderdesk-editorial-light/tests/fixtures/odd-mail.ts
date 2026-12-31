/**
 * 122 messages written to trip the engine up, by somebody who had not seen its code,
 * with what a person at the counter would write down for each.
 *
 * They have been worked on since, so they guard against going backwards and say
 * nothing about mail nobody has seen. That is measured on another set: see DEMO.md.
 */
export interface OddMail {
  id: string;
  text: string;
  /**
   * One entry for a line, as "item*count" in the unit we sell it by. "A|B": either is
   * right. "NC:words": not in our catalog, and it has to be seen. A "?" in front: a
   * person would ask first, so a question is right there.
   */
  want: string[];
  po?: string;
  /** Why the answer is what it is. */
  note?: string;
}

export const ODD_MAIL: OddMail[] = [
  {
    id: "a01",
    text: `hey its Tony, need 6 QO120s, 2 QO230 and a box of red wirenuts. also 3 sticks 3/4 emt. picking up at noon thx`,
    want: ["SQD-QO120*6", "SQD-QO230*2", "IDL-30-076|IDL-30-452*1", "ALD-EMT-075*3"],
  },
  {
    id: "a02",
    text: `From: Marcy Dunn <marcy@dunnhvac.example>
To: counter@pecatonicasupply.example
Subject: Parts for tomorrow
Date: Mon, Jan 11, 2027 at 4:12 PM

Good afternoon,

Please send the following to our shop at 2210 Harrison Ave:

- (2) 45/5 440V round dual run caps
- (1) 2 pole 40 amp contactor, 24V coil
- (4) 16x25x1 MERV 8 filters
- (1) universal hot surface ignitor 21D64-2

PO# 88213

Thank you,
Marcy Dunn
Service Coordinator
Dunn Heating & Cooling, Inc.
Office: 815-555-0142 ext 12 | Fax: 815-555-0143
2210 Harrison Ave, Suite 4, Rockford, IL 61104

CONFIDENTIALITY NOTICE: This e-mail and any attachments are for the sole use of the intended recipient(s) and may contain confidential information. If you are not the intended recipient, please delete all 3 copies of this message within 24 hours.`,
    want: ["PKD-TRCFD455*2", "PKD-C240A*1", "?FLA-PL8-16251*1", "WRO-21D64-2*1"],
    po: "88213",
    note: "4 filters against a case of 12: a question is fair",
  },
  {
    id: "a03",
    text: `PACKING SLIP
Order 0098812        Ship date 12/14/2026
Ship via: UPS Ground          Customer 40412

Item          Description                        Ord   Shp   B/O
HOM120        1P 20A BREAKER PLUG-ON              10    10     0
HOM230        2P 30A BREAKER PLUG-ON               4     4     0
LEV-BR20-W    20A DUPLEX RECEPTACLE WHITE         20    18     2
80703-W       DUPLEX WALLPLATE WHITE              20    20     0

Received by: ______________   Cartons: 2   Weight: 14.6 lb

can you send me this same order again please`,
    want: ["SQD-HOM120*10", "SQD-HOM230*4", "LEV-BR20-W*20", "LEV-80703-W*20"],
  },
  {
    id: "a04",
    text: `Qty\tPart #\tDescription\tUnit Price\tExt
25\tRAC-232\t4" SQ BOX 2-1/8 DEEP\t2.85\t71.25
25\tRAC-768\t1G MUD RING\t1.92\t48.00
100\tRAC-2122\t1/2 EMT SS CONN\t0.62\t62.00
2\t30-073\tORANGE WIRE NUTS BOX\t9.80\t19.60
\t\t\tSubtotal\t200.85
\t\t\tTax\t16.57
\t\t\tTotal\t217.42`,
    want: ["RAC-232*25", "RAC-768*25", "RAC-2122*100", "IDL-30-073*2"],
  },
  {
    id: "a05",
    text: `• 10 – 1/2" EMT connectors set screw @ $0.55
• 10 – 1/2" EMT couplings set screw @ $0.48
• 1 box 1/2" one hole straps @ $11.00
• 5 – 4" square covers, blank @ $0.90`,
    want: ["RAC-2122*10", "RAC-2022*10", "MIN-STR1H-050*1", "RAC-752*5"],
  },
  {
    id: "a06",
    text: `Voicemail from +1 (815) 555-0177, 48 seconds, transcribed:
"Hey good morning this is Bill over at uh Stateline Refrigeration I need uh two jugs of four ten A and uh one three eighths liquid line drier the eight cubic inch sweat and a a stick of uh seven eighths hard copper. Um if you can have that ready by ten I'll swing by. My number is 815 555 0177. Thanks bye."`,
    want: ["NRI-R410A-25*2", "SPO-C-083-S|EME-EK-083S*1", "MUE-CTACR-78-20*1"],
  },
  {
    id: "a07",
    text: `BILL OF MATERIAL - DWG E-201 REV C

ITEM  QTY  DESCRIPTION                                   MFR        CAT NO
1     3    CONTACTOR, 3P 25A, 120V COIL                  SCHNEIDER  LC1D25G7
2     3    OVERLOAD RELAY 12-18A                         SCHNEIDER  LRD21
3     1    CONTROL TRANSFORMER 100VA                     SQUARE D   9070T100D1
4     2    PUSHBUTTON, GREEN, FLUSH                      SCHNEIDER  XB4BA31
5     2    PUSHBUTTON, RED, FLUSH                        SCHNEIDER  XB4BA42
6     1    E-STOP, 40MM MUSHROOM                         SCHNEIDER  XB4BS8442
7     6    FUSE, CLASS CC, 10A TIME DELAY                BUSSMANN   LP-CC-10

NOTES:
1. ALL WIRING 600V MIN.
2. TORQUE TERMINALS TO 20 IN-LB.
3. ENCLOSURE BY OTHERS.
SCALE: 1:4   SHEET 2 OF 5   DRAWN: RJH   DATE 11/02/26`,
    want: ["SCH-LC1D25G7*3", "SCH-LRD21*3", "SQD-9070T100D1*1", "SCH-XB4BA31*2", "SCH-XB4BA42*2", "SCH-XB4BS8442*1", "BUS-LP-CC-10*6"],
  },
  {
    id: "a08",
    text: `Hi Renee, just checking you got my payment for the December statement? Let me know. Have a good weekend! - Pat`,
    want: [],
  },
  {
    id: "a09",
    text: `Why did the electrician break up with the battery? Because she was always negative. 2 thumbs up, 10/10 would tell again`,
    want: [],
  },
  {
    id: "a10",
    text: `Hola, necesito 5 breakers QO de 20 amperes, una caja de wire nuts rojos y 3 tubos de emt de media. Gracias, Beto`,
    want: ["?SQD-QO120*5", "IDL-30-076|IDL-30-452*1", "ALD-EMT-050*3"],
  },
  {
    id: "a11",
    text: ``,
    want: [],
  },
  {
    id: "a12",
    text: `   
   `,
    want: [],
  },
  {
    id: "a13",
    text: `need for the walk in cooler job:
defrost timer 8145-20
2 - 1/2" 120v solenoid asco 8210g094
ranco etc temp control
25lb 448a`,
    want: ["?PAR-8145-20*1", "ASC-8210G094*2", "?RAN-ETC-111000-000*1", "NRI-R448A-25*1"],
    note: "The other rows have a count and these two have none.",
  },
  {
    id: "a14",
    text: `Can you quote me on (12) LED tubes 4ft type B 4000K and (6) 2x4 flat panels, selectable. Also do you have exit signs w battery backup, red? need 3`,
    want: ["KEY-KT-LED15T8-48GC-840-DX2-G2*12", "LIT-CPANL-2X4-ALO6-SWW7-M2*6", "LIT-LQM-S-W-3-R-120-277-EL-N-M6|LIT-EXRG-EL-M6*3"],
  },
  {
    id: "a15",
    text: `1000 ft of 12/2 romex
500 ft 14/2 romex
250' 10/3 nm
200 ft #6 bare solid`,
    want: ["SWR-NMB-12-2-250*4", "SWR-NMB-14-2-250*2", "SWR-NMB-10-3-250*1", "SWR-BARE-6-SOL*200"],
  },
  {
    id: "a16",
    text: `Order for Smithfield Elementary

Roof top unit #3:
 2 ea belts B60
 1 ea belt A48
 2 ea 6205-2RS bearings
 12 ea 20x25x2 pleated merv 13

Roof top unit #4:
 1 ea belt BX68
 6 ea 24x24x2 merv 13`,
    want: ["GAT-B60*2", "GAT-A48*1", "SKF-6205-2RSH*2", "FLA-PL13-20252*1", "GAT-BX68*1", "?FLA-PL13-24242*1"],
  },
  {
    id: "a17",
    text: `We need pricing on:
a) Square D QO load center 200 amp 42 space main breaker - 1 pc
b) QO 2-pole 50A - 2 pcs
c) QO single pole 15A arc fault - 8 pcs
d) QO single pole 20A dual function - 6 pcs
e) SER cable 4/0-4/0-4/0-2/0 aluminum - 65 ft`,
    want: ["SQD-QO142M200PC*1", "SQD-QO250*2", "SQD-QO115CAFI*8", "SQD-QO120DF*6", "SWR-SER-4-0-4-0-4-0-2-0-AL*65"],
  },
  {
    id: "a18",
    text: `> On Jan 8, 2027, at 9:14 AM, Renee Kowalczyk <renee@pecatonicasupply.example> wrote:
> Hi Jim, we can do the 5hp Baldor at $612. Want me to order 1?
> The 3hp is 6 days out.

Yes go ahead with 2 of the 5 HP. Skip the 3hp. Also add 2 B68 belts.

Jim`,
    want: ["BAL-EM3615T*2", "GAT-B68*2"],
  },
  {
    id: "a19",
    text: `Need these ASAP - unit down at the nursing home
1 condenser fan motor 1/3 hp 1075 208-230v
1 cap 5 mfd 440v
1 fan blade 22" 3 blade`,
    want: ["FAS-D7908|USM-1861*1", "PKD-TOCF5*1", "LAU-60557301*1"],
  },
  {
    id: "a20",
    text: `10 1/2 emt
10 3/4 emt
20 1/2 ss conn
20 3/4 ss conn
10 1/2 ss coup
10 3/4 ss coup
1 bx 1/2 straps
1 bx 3/4 straps`,
    want: ["ALD-EMT-050*10", "ALD-EMT-075*10", "RAC-2122*20", "RAC-2123*20", "RAC-2022*10", "RAC-2023*10", "MIN-STR1H-050*1", "MIN-STR1H-075*1"],
  },
  {
    id: "a21",
    text: `Please ship to jobsite 1450 E State St, Rockford:
3 rolls 12 str black
2 rolls 12 str white
1 roll 12 str green
1 qt yellow 77
2 rolls super 33`,
    want: ["SWR-THHN-12-STR-BLK-500*3", "SWR-THHN-12-STR-WHT-500*2", "SWR-THHN-12-STR-GRN-500*1", "IDL-31-358*1", "MMM-33SUPER-3-4X66FT*2"],
  },
  {
    id: "a22",
    text: `Do you guys carry milwaukee m18 batteries? need 2 of the 5.0. and a pack of sawzall blades 18 tpi 6 inch`,
    want: ["NC:m18 batteries*2", "MIL-48-00-5184*1"],
  },
  {
    id: "a23",
    text: `Hey Renee, need a quote for 40 GFCI receptacles 20 amp white, 60 duplex 20a comm spec white, 40 decora plates single gang white and 60 duplex plates white nylon. Need by Friday.`,
    want: ["LEV-GFNT2-W|LEV-GFTR2-W*40", "LEV-BR20-W*60", "LEV-80401-NW*40", "LEV-80703-W*60"],
  },
  {
    id: "a24",
    text: `Material list
---------------
(1) Honeywell T6 Pro thermostat, 2 heat 2 cool TH6220U2000
(1) 18/8 tstat wire, 250 roll
(1) condensate pump 20ft lift
(2) SS2 float switches
(1) 36x36 pad
(1) 3/8 x 7/8 lineset 50 ft
(1) 60a non fused ac disconnect
(1) 3/4 whip 6ft`,
    want: ["HON-TH6220U2000*1", "SWR-TSTAT-18-8-250*1", "LGP-VCMA-20ULS*1", "REC-SS2*2", "DIV-UC3636-3*1", "MUE-LS-38-78-50*1", "ETN-DPU222R|SQD-QO200TR*1", "DIV-WHIP-075-6-8*1"],
  },
  {
    id: "a25",
    text: `Subject: Re: Re: Fwd: quote 10388

Renee - this looks good, please proceed with quote 10388 as is. Thanks!

Sent from my iPhone`,
    want: [],
    note: "an acceptance; nothing to list, but must not invent",
  },
  {
    id: "a26",
    text: `Date,Item,Qty,Notes
1/12/2027,QO115,12,panel A
1/12/2027,QO120,20,panel A
1/12/2027,QO220,2,water heater
1/12/2027,QO260,1,range hood subpanel`,
    want: ["SQD-QO115*12", "SQD-QO120*20", "SQD-QO220*2", "SQD-QO260*1"],
  },
  {
    id: "a27",
    text: `| Part | Qty |
|------|-----|
| FRN-R-30 | 10 |
| FRN-R-60 | 6 |
| LPJ-30SP | 3 |
| KTK-R-10 | 12 |`,
    want: ["BUS-FRN-R-30*10", "BUS-FRN-R-60*6", "BUS-LPJ-30SP*3", "BUS-KTK-R-10*12"],
  },
  {
    id: "a28",
    text: `need two dozen 1/2 inch 90s copper and a dozen tees same size, plus ten sticks of half inch type L`,
    want: ["MUE-CU90-12*24", "MUE-CUT-12*12", "MUE-CTL-12-10*10"],
  },
  {
    id: "a29",
    text: `quote please

3/4" ball valve threaded full port x 4
3/4" ball valve sweat x 6
1" check valve x 1
3/4 gate valve x 2
3/4 black iron 90s x 10
3/4 black tee x 4
3/4 x 4 black nipple x 6`,
    want: ["APO-77C-104-01*4", "APO-70-204-01*6", "NIB-T-413-B-1*1", "NIB-T-113-3-4*2", "WRD-BI-90-075*10", "WRD-BI-T-075*4", "WRD-BI-N-075-4*6"],
  },
  {
    id: "a30",
    text: `Hi there. I'm a homeowner and my furnace isn't lighting. The guy on youtube says I need a flame sensor or an ignitor. The old part says 21D64-2. Can I buy one? How much? It's a Goodman from 2009, 80,000 BTU.`,
    want: ["?WRO-21D64-2*1"],
    note: "A flame sensor or an ignitor: the number is a flame sensor's, and a rep would make sure.",
  },
  {
    id: "a31",
    text: `50 ft 1/0 thhn black
50 ft 3/0
120 ft 4 awg thhn blk
1 roll 6 green`,
    want: ["SWR-THHN-1-0-STR-BLK*50", "SWR-THHN-3-0-STR-BLK*50", "SWR-THHN-4-STR-BLK*120", "SWR-THHN-6-STR-GRN-500*1"],
  },
  {
    id: "a32",
    text: `REQUISITION 44871
Dept: Maintenance      Requested by: G. Sato     Needed: 1/15

LN  QTY UM  DESCRIPTION                                      EST COST
01  24  EA  RECEPTACLE HOSPITAL GRADE 20A WHITE                11.50
02   6  EA  WALLPLATE DUPLEX STAINLESS                          2.10
03   2  BX  BATTERY 9V INDUSTRIAL                              21.00
04   4  EA  EMERGENCY LIGHT 2 HEAD LED                         48.00
05   1  BX  GLOVES NITRILE LARGE BLACK                         19.00

Approved: ____________`,
    want: ["LEV-8300-W*24", "LEV-84003-40*6", "ENR-EN22*2", "LIT-ELM2L-UVOLT-LTP-M12*4", "SAS-66518*1"],
  },
  {
    id: "a33",
    text: `Goulds 1/2hp jet pump pressure switch, 30-50. Just 1. And 2 WD40s, 1 loctite blue.`,
    want: ["SQD-9013FSG2J21*1", "WDF-490057*2", "LOC-24221*1"],
  },
  {
    id: "a34",
    text: `10 ea strut 1-5/8 deep x 10'
50 ea 3/8 strut nuts w/spring
20 ea 3/8 threaded rod 10ft
2 box 3/8 hex nuts
1 bx 3/8 fender washers
20 beam clamps 3/8
1 bx 3/8 drop in anchors`,
    want: ["BLI-B22SH-120GLV*10", "BLI-N228ZN*50", "DOT-ATR-038-10*20", "DOT-HN-038*2", "DOT-FW-038-112*1", "DOT-BC-038*20", "RDH-RM-38*1"],
  },
  {
    id: "a35",
    text: `Good morning! Could I please get a price and availability on a Grundfos UPS15-58FRC, qty 2, and the Taco 007-F5, qty 1? Need zone valves too, V8043E1012, 3 of them. Thank you so much!! Kathy`,
    want: ["GRU-UPS15-58FRC*2", "TAC-007-F5*1", "HON-V8043E1012*3"],
  },
  {
    id: "a36",
    text: `Kip here. panel swap tomorrow. 200a homeline main breaker panel 30 space, 10 hom120, 4 hom115, 2 hom230, 1 hom250, 1 hom240, 4 homeline dual function 20s, 25 ft of 6/3 romex, 1 range receptacle flush.`,
    want: ["?SQD-HOM3060M200PC*1", "SQD-HOM120*10", "SQD-HOM115*4", "SQD-HOM230*2", "SQD-HOM250*1", "SQD-HOM240*1", "SQD-HOM120DF*4", "SWR-NMB-6-3*25", "LEV-279*1"],
    note: "The panel is the only thing in the list without a count.",
  },
  {
    id: "a37",
    text: `same as last week but only 5 of the 20s this time`,
    want: [],
    note: "nothing on file for a stranger: must ask or remark",
  },
  {
    id: "a38",
    text: `we need a couple of 3 pole 30 amp contactors 24 volt coil and a 90-340 fan relay`,
    want: ["PKD-C330A*2", "WRO-90-340*1"],
  },
  {
    id: "a39",
    text: `6203-2RS (4)
6204-2RS (4)
UCP205-16 (2)
SET3 (2)
A42 (1)
B55 (3)`,
    want: ["SKF-6203-2RSH*4", "SKF-6204-2RSH*4", "FYH-UCP205-16*2", "TIM-SET3*2", "GAT-A42*1", "GAT-B55*3"],
  },
  {
    id: "a40",
    text: `Could you quote 1 each:
30A 240V non fused 3R safety switch, general duty
60A 600V 3 pole fusible heavy duty nema 1
and 3 fuses for it, 60 amp 600v time delay RK5`,
    want: ["SQD-DU221RB*1", "SQD-H362*1", "BUS-FRS-R-60*3"],
  },
  {
    id: "b01",
    text: `lads, can ye send out 4 of the 50/5 round caps and 3 of the 5 mfd 370, one 2 pole 30a 24v contactor and a tub of coil cleaner (the gallon nu brite). cheers`,
    want: ["PKD-TRCFD505*4", "PKD-TOC5*3", "PKD-C230A*1", "NUC-4291-08*1"],
  },
  {
    id: "b02",
    text: `Hi, following up on my call. Here's what the inspector wrote up:
- Replace smoke alarms, 6 units, 120V w/ battery backup
- Install GFCI outlets at kitchen counter (4, 20 amp, tamper resistant, white)
- Install weatherproof in-use covers on 2 exterior outlets
- Label the panel
Please price the material.`,
    want: ["BRK-9120B*6", "LEV-GFTR2-W*4", "?TAY-MM420C*2"],
    note: "Two outlets say how many covers, and not which cover.",
  },
  {
    id: "b03",
    text: `Amazon.com order #113-5555555-0000000
Leviton BR20-W 20 Amp, 125 Volt, Commercial Grade, White (10-Pack)
Qty: 2
$38.97
Sold by: Amazon.com

can you beat this?`,
    want: ["LEV-BR20-W*20"],
    note: "2 ten packs = 20; 2 with a question acceptable",
  },
  {
    id: "b04",
    text: `INVOICE #55120
Bill To: J&R Mechanical   Terms: Net 30
Qty   Item                                   Price     Amount
2     Fasco D7909 Condenser Motor 1/4HP      $92.40    $184.80
2     5 MFD 440V Run Capacitor               $6.15     $12.30
1     Supco SPP6 Hard Start                  $18.75    $18.75
      Freight                                          $14.00
      Total                                            $229.85

Need the same thing for another unit. Thx, Rob`,
    want: ["FAS-D7909*2", "PKD-TOCF5*2", "SUP-SPP6*1"],
  },
  {
    id: "b05",
    text: `3 x QO2100
1 x QO2125
2 x QO360`,
    want: ["SQD-QO2100*3", "NC:QO2125*1", "SQD-QO360*2"],
    note: "QO2125 is not in the catalog",
  },
  {
    id: "b06",
    text: `need 2 breakers`,
    want: ["?NC:breakers*2"],
    note: "must ask which",
  },
  {
    id: "b07",
    text: `whats ur price on 410a and 454b per jug`,
    want: ["?NRI-R410A-25*1", "?CHE-R454B-20*1"],
    note: "They ask for the price of a jug and not how many they want.",
  },
  {
    id: "b08",
    text: `Steve,
Two things. First, the compressor on RTU-5 is shot, we'll order that from Trane direct. Second I need from you 3 contactors C340A, 1 roll of 5/8 soft copper, 1 roll 3/8 soft copper, 1 tube of stay silv 15 and 1 bottle nitrogen if you do that.
Dave`,
    want: ["PKD-C340A*3", "MUE-ACR-58-50*1", "MUE-ACR-38-50*1", "HAR-15620F1*1", "NC:nitrogen*1"],
  },
  {
    id: "b09",
    text: `Item 1: HU361RB, 2 ea
Item 2: H361, 1 ea
Item 3: D221NRB, 1 ea
Item 4: QO200TR, 4 ea
Delivery required 1/20/2027. FOB destination.`,
    want: ["SQD-HU361RB*2", "SQD-H361*1", "SQD-D221NRB*1", "SQD-QO200TR*4"],
  },
  {
    id: "b10",
    text: `20 - 4" sq deep boxes
20 - 4 sq 1 gang mud rings 5/8
10 - 4 sq 2 gang mud rings
5 - handy boxes deep
5 - handy box covers duplex
10 - 4" octagon boxes
1 bag 8" zip ties black`,
    want: ["RAC-232*20", "RAC-768*20", "RAC-778*10", "RAC-670*5", "RAC-864*5", "RAC-125|RAC-167*10", "DOT-CT-8-50-BLK*1"],
  },
  {
    id: "b11",
    text: `Hi - our PO 4500098812 (attached) covers 100 ea RAC-192, 100 ea RAC-752 and 4 bx 221-413. Please confirm price and ship date. Do not backorder.

Lisa Park | Purchasing | Tri-County Controls
T 608.555.0119 | M 608.555.0120
"The best way to predict the future is to create it."`,
    want: ["RAC-192*100", "RAC-752*100", "WAG-221-413*4"],
    po: "4500098812",
  },
  {
    id: "b12",
    text: `200 wagos, the 2 port ones
100 3 port
50 five port`,
    want: ["WAG-221-412*2", "WAG-221-413*2", "WAG-221-415*2"],
  },
  {
    id: "b13",
    text: `Hey man need 12 filters 20x20x1 and 24 filters 16x20x1 and 12 20x25x4 the pleated kind merv 8`,
    want: ["FLA-PL8-20201*1", "FLA-PL8-16201*2", "FLA-PL8-20254*2"],
  },
  {
    id: "b14",
    text: `Transformer 40va 120/240 to 24v - 5
Rib relay 24v coil - 5
Honeywell S8610U - 2
thermocouple 36" - 6`,
    want: ["PKD-PF42440|HON-AT72D1683*5", "?NC:rib relay*5", "HON-S8610U3009*2", "HON-Q340A1090|ROB-1980-036*6"],
  },
  {
    id: "b15",
    text: `Weekly truck stock - Jan 11
Van 1: 2x 35/5, 2x 45/5, 1x SPP6, 1x C230A
Van 2: 2x 40/5, 1x 45/5, 2x C240A
Van 3: ok this week`,
    want: ["PKD-TRCFD355|PKD-TOCFD355*2", "PKD-TRCFD455|PKD-TOCFD455*2", "SUP-SPP6*1", "PKD-C230A*1", "PKD-TRCFD405|PKD-TOCFD405*2", "PKD-TRCFD455|PKD-TOCFD455*1", "PKD-C240A*2"],
  },
  {
    id: "b16",
    text: `Bonjour, je voudrais commander 10 disjoncteurs QO120 et 2 QO240. Livraison vendredi SVP. Merci`,
    want: ["SQD-QO120*10", "SQD-QO240*2"],
  },
  {
    id: "b17",
    text: `Guten Tag, bitte 4 Stück SKF 6205-2RSH und 2 Stück SKF 6308-2Z liefern. Mit freundlichen Grüßen, H. Braun`,
    want: ["SKF-6205-2RSH*4", "SKF-6308-2Z*2"],
  },
  {
    id: "b18",
    text: `1/2" LB - no wait 3/4 LB pvc, 4 of them. and 6 3/4 pvc 90s, 10 sticks 3/4 sch 40, 10 couplings 3/4 pvc, 1 can glue`,
    want: ["CAR-E986E*4", "CTX-EL90-PVC-075*6", "CTX-PVC40-075*10", "CAR-E940E*10", "OAT-31013*1"],
  },
  {
    id: "b19",
    text: `Please quote qty 100, 250 and 500 of RAC-2123`,
    want: ["?RAC-2123*100"],
    note: "price breaks: one line with a question or three; must not add up",
  },
  {
    id: "b20",
    text: `Need 1 box of tapcons 1/4 x 1 3/4 and 1 box 3/16 x 1 1/4 and the bits for them`,
    want: ["TAP-HWH-14-134*1", "TAP-HWH-316-114*1", "?NC:bits*1"],
  },
  {
    id: "b21",
    text: `Quick one - 2 L14-30 plugs, 2 L5-30 plugs + 2 L5-30 connectors, 50 ft 10/4 soow, 50ft 12/3 SO cord`,
    want: ["HUB-HBL2711*2", "HUB-HBL2611*2", "HUB-HBL2613*2", "SWR-SOOW-10-4*50", "SWR-SOOW-12-3*50"],
  },
  {
    id: "b22",
    text: `do you have any 400w metal halide ballast kits? i need 3, and 6 lamps to go w them`,
    want: ["PHL-71A6071-001D|PHL-71A6051-001D*3", "SYL-M400-U*6"],
  },
  {
    id: "b23",
    text: `Tuesday 1/12 list for Bluebird Apartments (24 units):
smoke/co combos - 24
toggle switches white 15a sp - 48
3 way toggles white - 12
duplex recept white 15a TR - 96
toggle plates white - 60
duplex plates white - 96`,
    want: ["BRK-SC9120B*24", "LEV-1451-2W*48", "LEV-1453-2W*12", "LEV-T5320-W*96", "LEV-80701-W*60", "LEV-80703-W*96"],
  },
  {
    id: "b24",
    text: `Hi Renee,

Hope you had a great New Year. The kids are back in school finally!

I need to get some things for the Miller job. We're putting in a new 3 ton system, so I'll need the 3/8 x 3/4 lineset (50 footer), a pad (36 by 36), a 60 amp pull-out non-fused, one half inch whip, and a 1/2 hp ECM blower like the Evergreen.  Oh and two float switches, the inline kind.

Let me know if anything is out of stock. Should be a 2 day job so if I have it by Thursday we're good.

Best,
Tom`,
    want: ["MUE-LS-38-34-50*1", "DIV-UC3636-3*1", "ETN-DPU222R*1", "DIV-WHIP-050-6-10*1", "GTQ-6205X*1", "REC-SS1*2"],
  },
  {
    id: "b25",
    text: `10 #10 stranded black, 5 white, 5 red, 5 green - all 500 ft rolls`,
    want: ["SWR-THHN-10-STR-BLK-500*10", "SWR-THHN-10-STR-WHT-500*5", "SWR-THHN-10-STR-RED-500*5", "SWR-THHN-10-STR-GRN-500*5"],
  },
  {
    id: "b26",
    text: `Cancel the 6 QO120GFI from yesterday and send 6 QO120DF instead.`,
    want: ["SQD-QO120DF*6"],
  },
  {
    id: "b27",
    text: `Pls ship 1 ea NEMA size 1 starter 120v coil in enclosure, with heaters B19.5 (3 pcs)`,
    want: ["SQD-8536SCG3V02S*1", "SQD-B19.5*3"],
  },
  {
    id: "b28",
    text: `Unit model: 24ACC636A003  serial 2315E18822
Needs: condenser fan motor 1/4hp 1075 rpm 230v, 
dual cap 40/5 440
contactor 2p 30a 24v`,
    want: ["?FAS-D7909*1", "?PKD-TRCFD405|PKD-TOCFD405*1", "?PKD-C230A*1"],
    note: "Three things named bare in a list. One of each is likely, and a rep would say so.",
  },
  {
    id: "b29",
    text: `Hi, is it ok if I return 3 HOM230? Got the wrong ones. Need 3 QO230 in place of them`,
    want: ["SQD-QO230*3"],
  },
  {
    id: "b30",
    text: `box of 1/2" x 3-3/4 wedge anchors (3 boxes)
box of 3/8 x 3 wedge anchors (2 boxes)
#8 x 1/2 tek screws, 500 pcs
#10 x 3/4 teks, 1000`,
    want: ["RDH-WS-1236*3", "RDH-WS-3830*2", "DOT-SDS-8-12*5", "DOT-SDS-10-34*10"],
  },
  {
    id: "b31",
    text: `please send 1 fluke 116, 1 ncvt1p, 1 pair kleins 9" linesman, 1 step bit #4`,
    want: ["FLU-FLUKE-116*1", "KLE-NCVT1P*1", "KLE-D213-9NE*1", "MIL-48-89-9204*1"],
  },
  {
    id: "b32",
    text: `Need price on:
QO120 - 100
QO120 - 50 (second building)
QO12O - 10`,
    want: ["SQD-QO120*100", "SQD-QO120*50", "?SQD-QO120*10"],
    note: "The third time the same breaker with nothing to say what for.",
  },
  {
    id: "b33",
    text: `What size breaker do I need for a 5 ton condenser, MCA 34 MOP 50?`,
    want: [],
    note: "a technical question; a line with a question is acceptable, silent is not",
  },
  {
    id: "b34",
    text: `UCF205-16   2
UCFL205-16  2
AK56H  1
H-1 bushing 1
4L360  2
3VX500 3`,
    want: ["FYH-UCF205-16*2", "FYH-UCFL205-16*2", "BRO-AK56H*1", "BRO-H-1*1", "GAT-4L360*2", "GAT-3VX500*3"],
  },
  {
    id: "b35",
    text: `Need 3 lengths of 1" rigid, 2 lengths 2" rigid, 4 1" LBs, 100' of 1/2 sealtite, 10 1/2" straight sealtite connectors & 10 90s`,
    want: ["WHT-RMC-100*3", "WHT-RMC-200*2", "CRH-LB37*4", "ELF-LFMC-050-100*1", "ARL-LT50*10", "ARL-LT9050*10"],
  },
  {
    id: "b36",
    text: `Order confirmation needed by EOD. Ship complete.
 
Qty 8   Lithonia IBE 18LM MVOLT 40K
Qty 2   Lithonia TWX1 LED P2 40K MVOLT PE DDBTXD
Qty 4   Lithonia ECRG RD M6`,
    want: ["LIT-IBE-18LM-MVOLT-40K*8", "LIT-TWX1-LED-P2-40K-MVOLT-PE-DDBTXD*2", "LIT-ECRG-RD-M6*4"],
  },
  {
    id: "b37",
    text: `2ea 24x24x4 merv8, case qty
3 cases 12x24x2
1 case 20x25x1 merv 13`,
    want: ["FLA-PL8-24244*2", "FLA-PL8-12242*3", "FLA-PL13-20251*1"],
  },
  {
    id: "b38",
    text: `Hey, looking for a job. I have 8 years of experience as a counter guy and a clean driving record. Call me 815-555-0166. Mark`,
    want: [],
  },
  {
    id: "b39",
    text: `Your verification code is 481920. It expires in 10 minutes. Do not share it.`,
    want: [],
  },
  {
    id: "b40",
    text: `Milk
Eggs (12)
2 lbs ground beef
Bread
AA batteries`,
    want: ["?ENR-EN91*1"],
    note: "a shopping list; batteries we do carry",
  },
  {
    id: "c01",
    text: `Need 4 QO120, not the GFCI ones, just regular. and 1 QO120GFI`,
    want: ["SQD-QO120*4", "SQD-QO120GFI*1"],
  },
  {
    id: "c02",
    text: `Hi, please quote the below, we do not need the wire nuts, we have plenty.
- 6 HOM120CAFI
- 2 HOM115CAFI
- 50 yellow wire nuts`,
    want: ["SQD-HOM120CAFI*6", "SQD-HOM115CAFI*2"],
    note: "wire nuts contradictory: a question is right",
  },
  {
    id: "c03",
    text: `Ship 5 sticks 2" EMT, 5 couplings, 4 connectors and 2 90s, all 2 inch.`,
    want: ["ALD-EMT-200*5", "RAC-2028*5", "RAC-2128*4", "ALD-EL90-EMT-200*2"],
  },
  {
    id: "c04",
    text: `Hello, attached is our order.

Item no.: 100045
SKF 6206-2RS1   
Quantity: 8
Price: $9.12

Item no.: 100046
SKF 6305-2RS1
Quantity: 4
Price: $11.40`,
    want: ["SKF-6206-2RS1*8", "SKF-6305-2RS1*4"],
  },
  {
    id: "c05",
    text: `I got 14 units at the complex, each one needs a 35/5 cap and a contactor 2 pole 30a 24v. so 14 of each plus 2 spares of each`,
    want: ["PKD-TRCFD355|PKD-TOCFD355*16", "PKD-C230A*16"],
  },
  {
    id: "c06",
    text: `yo u got any r22 left? need a 30 lb jug. and a tube of leak detector bubbles`,
    want: ["NRI-R22-30*1", "NUC-4182-24*1"],
  },
  {
    id: "c07",
    text: `Order:
QO230 x2
QO240 x1

Actually make the QO230 x3. Thanks`,
    want: ["SQD-QO230*3", "SQD-QO240*1"],
  },
  {
    id: "c08",
    text: `Gentlemen,

Kindly provide your best pricing for the following material for the Wilson Middle School project, bid due 01/22/27:

1. 150 LF - 2" Schedule 40 PVC conduit
2. 15 EA - 2" PVC couplings
3. 6 EA - 2" PVC 90 degree elbows
4. 6 EA - 2" PVC male adapters
5. 450 LF - #4 AWG THHN black
6. 150 LF - #6 AWG THHN green

Prices to remain firm for 60 days.`,
    want: ["CTX-PVC40-200*15", "CAR-E940J*15", "CTX-EL90-PVC-200*6", "CAR-E943J*6", "SWR-THHN-4-STR-BLK*450", "?SWR-THHN-6-STR-GRN-500*1"],
    note: "150 ft, and it comes on reels of 500 ft. They may want it cut.",
  },
  {
    id: "c09",
    text: `2 T6 stats with wifi
1 sensi
1 visionpro 8000
2 lockboxes for tstat`,
    want: ["HON-TH6320WF2003*2", "WRO-1F87U-42WF*1", "HON-TH8321WF1001*1", "HON-TG511A1000*2"],
  },
  {
    id: "c10",
    text: `aprilaire 213 filter x3
aprilaire 35 water panel x6
aprilaire 10 water panel x 2
honeywell fc100a1037 x 4`,
    want: ["APR-213*3", "APR-35*6", "APR-10*2", "HON-FC100A1037*4"],
  },
  {
    id: "c11",
    text: `Truck 12 is out of:
nitrile gloves L
wd40
foil tape
electrical tape black 3m
cable ties 11"
AA batteries`,
    want: ["?SAS-66518*1", "?WDF-490057*1", "?NSH-324A-2.5X60*1", "?MMM-33SUPER-3-4X66FT*1", "?DOT-CT-11-50-BLK*1", "?ENR-EN91*1"],
    note: "What the truck is out of, and not how many of each.",
  },
  {
    id: "c12",
    text: `2 (two) Taco SR501-5 relays
1 (one) Honeywell L8148E1265
3 (three) Amtrol EX-30 tanks
1 (one) Watts 1156F 1/2`,
    want: ["TAC-SR501-5*2", "HON-L8148E1265*1", "AMT-EX-30*3", "WAT-1156F*1"],
  },
  {
    id: "c13",
    text: `Can I get a half dozen 60 amp RK5 250 volt fuses and a half dozen of the 30s, same type`,
    want: ["BUS-FRN-R-60*6", "BUS-FRN-R-30*6"],
  },
  {
    id: "c14",
    text: `Need by 1/14. Job name: Unit 5 at 3500 Broadway. 
Contact Al 815-555-0131.
1-R410A 25lb
1-3/8 drier 16 cu in
1-sight glass 3/8
50' 3/8 x 7/8 lineset`,
    want: ["NRI-R410A-25*1", "SPO-C-163-S|EME-EK-163S*1", "SPO-SA-13S*1", "MUE-LS-38-78-50*1"],
  },
  {
    id: "c15",
    text: `15A single pole Eaton BR - 10
20A single pole Eaton BR - 20
30A 2 pole Eaton BR - 2
50A 2 pole Eaton CH - 1
20A Siemens single - 6`,
    want: ["ETN-BR115*10", "ETN-BR120*20", "ETN-BR230*2", "ETN-CH250*1", "SIE-Q120*6"],
  },
  {
    id: "c16",
    text: `Please quote Cutler Hammer CH2100 x 1, CH230 x 2 and GE THQL2150 x 1, GE THQL1115 x 4`,
    want: ["NC:CH2100*1", "ETN-CH230*2", "GEI-THQL2150*1", "GEI-THQL1115*4"],
  },
  {
    id: "c17",
    text: `6 cans of brake clean, 2 cans contact cleaner, 1 pint pipe dope rectorseal, 4 sheets of plywood`,
    want: ["CRC-05089*6", "CRC-05103*2", "REC-25431*1", "NC:plywood*4"],
  },
  {
    id: "c18",
    text: `Looking to get 3 Baldor 7.5 HP 1800 3ph motors, 213T, and one 10hp same speed. Also a 3/4 hp single phase 56 frame.`,
    want: ["BAL-EM3710T*3", "BAL-EM3714T*1", "BAL-L3507*1"],
  },
  {
    id: "c19",
    text: `quantity 6: 1-1/4" EMT
quantity 6: 1-1/4" EMT couplings set screw
quantity 4: 1-1/4" connectors set screw
quantity 3: 1-1/4" EMT 90s`,
    want: ["ALD-EMT-125*6", "RAC-2025*6", "RAC-2125*4", "ALD-EL90-EMT-125*3"],
  },
  {
    id: "c20",
    text: `Subject: PO 7719 
Vendor: Pecatonica Supply
Ship To: Kettleridge Mechanical, 88 Quarry Rd, Freeport IL 61032

LINE  PART NUMBER        DESC                QTY   U/M  UNIT     EXT
10    TH4210U2002        T4 PRO              4     EA   58.00    232.00
20    TH1110D2009        T1 PRO              10    EA   24.50    245.00
30    50M56X-843         UNIV IFC            2     EA   148.00   296.00
40    760-401            FLAME SENSOR        6     EA   9.25     55.50
                                             TOTAL              828.50`,
    want: ["HON-TH4210U2002*4", "HON-TH1110D2009*10", "WRO-50M56X-843*2", "WRO-760-401*6"],
    po: "7719",
  },
  {
    id: "c21",
    text: `we used 7 QO120 on the last job and 3 are left. send 10 more`,
    want: ["SQD-QO120*10"],
  },
  {
    id: "c22",
    text: `Hi this is Al from Riverside. Need prices on 4in octagon box deep (25), 4 octagon blank covers (25), romex connectors 3/8 (1 box of 100), 14/3 romex (1 coil)`,
    want: ["RAC-167*25", "RAC-722*25", "ARL-NM94*1", "SWR-NMB-14-3-250*1"],
  },
  {
    id: "c23",
    text: `RFQ
Please quote 5 pcs each:
XB4BA31
XB4BA42
RH2B-UAC120V
RH2B-UAC24V
SH2B-05`,
    want: ["SCH-XB4BA31*5", "SCH-XB4BA42*5", "IDC-RH2B-UAC120V*5", "IDC-RH2B-UAC24V*5", "IDC-SH2B-05*5"],
  },
  {
    id: "c24",
    text: `Goodman unit needs: 
B1340021 contactor? whatever crosses to it, 2 pole 30 amp
CAP050450440RTP 45/5/440 round`,
    want: ["PKD-C230A*1", "?PKD-TRCFD455*1"],
    note: "A number of another maker, and no count.",
  },
  {
    id: "c25",
    text: `do NOT ship until Monday. 
3 L6-30 plugs
3 L6-30 connectors
100 ft 12/3 sj cord black`,
    want: ["HUB-HBL2621*3", "HUB-HBL2623*3", "?SWR-SOOW-12-3*100"],
  },
  {
    id: "c26",
    text: `Hi, quick price check. What's your cost on 1 roll of 12-2 MC and 1 roll 12-3 MC? Home Depot has it at $148.`,
    want: ["SWR-MC-12-2-250*1", "SWR-MC-12-3-250*1"],
  },
  {
    id: "c27",
    text: `Panel schedule LP-1
CKT 1  20A 1P  LIGHTS
CKT 3  20A 1P  RECEPTS
CKT 5  20A 1P  RECEPTS
CKT 2,4  30A 2P  WATER HEATER
CKT 6,8  50A 2P  RANGE
Square D QO`,
    want: ["SQD-QO120*3", "SQD-QO230*1", "SQD-QO250*1"],
    note: "asking is right",
  },
  {
    id: "c28",
    text: `Pls send:
1.5" ball valve brass - 2
2" ball valve - 1
1/2 gas ball valve - 5
3/4 gas ball valve - 5
3/4 blk pipe 21' - 4`,
    want: ["APO-70-107-01*2", "APO-70-108-01*1", "BLU-GBV050*5", "BLU-GBV075*5", "WRD-BI-P-075-21*4"],
  },
  {
    id: "c29",
    text: `It's 20 below here and three units are down at 40 Main St. I need 2 ICM102 timers and 1 S8910U and a 40 VA transformer right now, call me 779-555-0188`,
    want: ["ICM-ICM102*2", "HON-S8910U3000*1", "HON-AT72D1683|PKD-PF42440*1"],
  },
  {
    id: "c30",
    text: `Budget number only:
Qty 24 – LED high bay, 18,000 lumen, linear
Qty 12 – LED vapor tight 4'
Qty 30 – LED strip 4'
Qty 6 – wall pack w/ photocell`,
    want: ["LIT-IBE-18LM-MVOLT-40K*24", "LIT-CSVT-L48-ALO3-MVOLT-SWW3-80CRI*12", "LIT-CSS-L48-ALO3-MVOLT-SWW3-80CRI*30", "LIT-TWX1-LED-P2-40K-MVOLT-PE-DDBTXD*6"],
  },
  {
    id: "c31",
    text: `Mike's reply is in CAPS:
> 4 QO130 - YES
> 2 QO260 - NO
> 1 QO330 - YES, MAKE IT 2`,
    want: ["SQD-QO130*4", "SQD-QO330*2"],
  },
  {
    id: "c32",
    text: `🔧 need:
✅ 3 A60 belts
✅ 2 B75 belts
❌ no bearings this time
👍 thx`,
    want: ["GAT-A60*3", "GAT-B75*2"],
  },
  {
    id: "c33",
    text: `one hundred feet of half inch emt, 25 half inch compression connectors raintight, and 15 couplings to match`,
    want: ["ALD-EMT-050*10", "RAC-2902RT*25", "RAC-2922RT*15"],
  },
  {
    id: "c34",
    text: `Customer: Calder Mill Packaging
We are looking for the following items for our shutdown on Jan 23-24:
Pillow block 1-7/16 (4), sheave BK60H (2) w/ H-7/8 bushing (2), motor starter overloads LRD32 (3), 3 phase monitor ICM450A (2)`,
    want: ["FYH-UCP207-23*4", "BRO-BK60H*2", "BRO-H-7-8*2", "SCH-LRD32*3", "ICM-ICM450A*2"],
  },
  {
    id: "c35",
    text: `need 10 breakers 20 amp single pole and 2 30 amp double pole for a homeline panel`,
    want: ["SQD-HOM120*10", "SQD-HOM230*2"],
  },
  {
    id: "c36",
    text: `Order 1: 5 boxes 74B
Order 2: 5 boxes 76B
PO for order 1 is 3301, PO for order 2 is 3302`,
    want: ["IDL-30-074*5", "IDL-30-076*5"],
  },
  {
    id: "c37",
    text: `Greg says we're short 30 tstat wire 18/5... i think he means 30 feet lol. just send a roll. also 1 TH4110U2005`,
    want: ["SWR-TSTAT-18-5-250*1", "HON-TH4110U2005*1"],
  },
  {
    id: "c38",
    text: `Return address: PO Box 120, Belvidere IL 61008

We'd like (3) three-way decora switches, (6) single pole decora, (9) decora plates 1-gang & (1) diva dimmer.`,
    want: ["LEV-5603-2W*3", "LEV-5601-2W*6", "LEV-80401-NW*9", "LUT-DVCL-153P-WH*1"],
  },
  {
    id: "c39",
    text: `Thanks for the quote. We went with another supplier this time. We'll keep you in mind for the next one.

On Tue, Jan 5 Renee wrote:
> 12 FRN-R-30 @ 6.10
> 3 D222N @ 210.00`,
    want: [],
    note: "lost: ordering anything is wrong",
  },
  {
    id: "c40",
    text: `Two 3 pole 40s 24v contactors, four 40/5 rounds, a dozen 9 volts`,
    want: ["PKD-C340A*2", "PKD-TRCFD405*4", "ENR-EN22*1"],
  },
  {
    id: "c41",
    text: `4x4 pvc jbox - 3
6x6 pvc jbox - 2
12x12x6 3R box - 1
bell box 3/4 hubs 1 gang - 4 w/ blank covers`,
    want: ["CAR-E989NNJ*3", "CAR-E987R*2", "HOF-A12R126*1", "HUB-5324-0*4", "HUB-5173-0*4"],
  },
  {
    id: "c42",
    text: `Good Morning,
Could you check stock on 5320-W? We need 200. If you don't have the white, ivory is fine.
-- 
Dave Ruiz, Estimator
Office 24/7: 1-800-555-0100`,
    want: ["LEV-T5320-W*200"],
    note: "5320-W (non TR) is not T5320; question fine",
  },
];
