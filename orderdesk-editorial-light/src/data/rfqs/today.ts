import type { Rfq } from "@/lib/types";
import { line } from "./answer";

/** Today's mail apart from the five samples. */
export const TODAY: Rfq[] = [
  {
    id: "RFQ-2051", channel: "email", from: { name: "Theo Lindgren", email: "theo@tworiversmakers.example" },
    customerId: null, owner: "renee", subject: "do you sell to the public?", daysAgo: 0, time: "09:56",
    body: `Hello! A friend who does electrical work said to try you. We are a small community workshop (non profit) and are setting up backup power for our freezers. We don't have an account, can we pay by card?

What we think we need:

L5-30 twist lock plug (male) x4
L5-30 twist lock connector (female) x4
10/3 SO cord, 100 feet
7500 watt portable generator, 1
black nitrile gloves, size large, 2 boxes

If any of this is wrong for the job please tell me, I am a woodworker not an electrician :)

Theo Lindgren
Two Rivers Makers`,
    expected: {
      rush: false,
      lines: [
        line("L5-30 twist lock plug (male) x4", "HUB-HBL2611", 4, { traits: ["partial"] }),
        line("L5-30 twist lock connector (female) x4", "HUB-HBL2613", 4, { traits: ["partial"] }),
        line("10/3 SO cord, 100 feet", null, 100, { traits: ["not-carried", "uom"] }),
        line("7500 watt portable generator, 1", null, 1, { traits: ["not-carried"] }),
        line("black nitrile gloves, size large, 2 boxes", "RAD-NG6-L-BLK", 2, { traits: ["uom"] }),
      ],
    },
  },
  {
    id: "RFQ-2050", channel: "pdf", from: { name: "Warren Ott", email: "wott@marrowcreekschools.example" },
    customerId: "C-1119", owner: "renee", subject: "RFQ 27-014, lamps, filters and custodial", daysAgo: 0, time: "09:41",
    attachment: {
      filename: "MCCS_RFQ_27-014.pdf",
      kind: "digital",
      cover: "Good morning Renee,\nPlease see the attached request for quotation. The tubes are the big one this year.\nWarren Ott",
    },
    body: `MARROW CREEK COMMUNITY SCHOOLS
Facilities Office, 300 Academy Street, Byron, IL 61010

REQUEST FOR QUOTATION
RFQ number: 27-014
Quotes are due by 3:00 PM, five business days from the date of this request.
Contact: Warren Ott, Facilities Supervisor, 815-555-0164

Item  Qty  Unit  Description
1     300  EA    LED T8 tube, 48 in, 15 W, 4000K, Type B ballast bypass. Target price $7.45 each
2     12   CS    Filter, pleated, MERV 8, 24x24x2, 12 per case
3     8    CS    Filter, pleated, MERV 8, 20x20x2, 12 per case
4     40   EA    Receptacle, duplex, commercial grade, 20A 125V, white
5     6    EA    Exit sign, LED, battery backup, red or green letters
6     10   BX    Gloves, nitrile, black, large, 100 per box

TERMS AND CONDITIONS
1. Prices shall include delivery to the district warehouse, FOB destination.
2. The district is exempt from sales tax. A certificate is available on request.
3. Delivery is required within 14 days.
4. The district may accept or reject any item or the whole quote.
5. No purchase is authorized without a district purchase order.`,
    asks: [
      {
        text: "1     300  EA    LED T8 tube, 48 in, 15 W, 4000K, Type B ballast bypass. Target price $7.45 each",
        price: 7.45,
        reason: "They change about 1,200 tubes a year and have bought them online until now. I would like the rest of the buildings.",
        by: "renee",
      },
    ],
    expected: {
      rush: false,
      needByDays: 14,
      lines: [
        line("1     300  EA    LED T8 tube, 48 in, 15 W, 4000K, Type B ballast bypass. Target price $7.45 each", "KEY-KT-LED15T8-48GC-840-DX2-G2", 300, { requestedPrice: 7.45, traits: ["below-floor", "short-stock"] }),
        line("2     12   CS    Filter, pleated, MERV 8, 24x24x2, 12 per case", "FLA-PL8-24242", 12, { traits: ["uom"] }),
        line("3     8    CS    Filter, pleated, MERV 8, 20x20x2, 12 per case", "FLA-PL8-20202", 8, { traits: ["uom"] }),
        line("4     40   EA    Receptacle, duplex, commercial grade, 20A 125V, white", "LEV-BR20-W", 40),
        line("5     6    EA    Exit sign, LED, battery backup, red or green letters", "LIT-EXRG-EL-M6", 6),
        line("6     10   BX    Gloves, nitrile, black, large, 100 per box", "RAD-NG6-L-BLK", 10, { traits: ["uom"] }),
      ],
    },
  },
  {
    id: "RFQ-2048", channel: "email", from: { name: "Shawna Beck", email: "shawna@corbinlane.example" },
    customerId: "C-1165", owner: "tomas", subject: "holiday hours??", daysAgo: 0, time: "09:14",
    body: `Hi Tomas!

Quick one, are you guys open the day after the holiday? And is the counter on normal hours or closing at noon like last year? Marcus wants to send 2 of the guys over for filters and I told him to hold off until I heard from you.

Thanks!!
Shawna

Shawna Beck | Corbin Lane Properties | 608-555-0157`,
    expected: { rush: false, lines: [] },
  },
  {
    id: "RFQ-2047", channel: "pdf", from: { name: "Gary Lindqvist", email: "gary@pellwoodelectric.example" },
    customerId: "C-1071", owner: "renee", subject: "can you beat this", daysAgo: 0, time: "09:02",
    attachment: {
      filename: "Quote_55172_Pellwood.pdf",
      kind: "digital",
      cover: "Renee, got this from the other guys yesterday. Rather buy from you but not for more. Need to know by noon.\nGary",
    },
    body: `SUGAR FORK ELECTRIC WHOLESALE
Quotation 55172                                          Page 1 of 1

Quoted to: Pellwood Electric, attn. Gary Lindqvist
Job: 200 amp service change, Lundeen residence

Ln  Qty  Item                  Description                     Unit price  Extended
1   1    HOM3060M200PC         Load center 200A main breaker       189.00    189.00
2   8    HOM120                Breaker 1 pole 20A                    5.79     46.32
3   2    HOM230                Breaker 2 pole 30A                   12.10     24.20
4   60   SER 4/0-4/0-4/0-2/0   Aluminum service cable, per ft        3.79    227.40
5   50   #6 bare solid         Copper ground wire, per ft            0.99     49.50

                                                         Merchandise total   536.42
Prices firm for 10 days. Freight allowed on orders over 500.00.`,
    asks: [
      {
        text: "1   1    HOM3060M200PC         Load center 200A main breaker       189.00    189.00",
        price: 189,
        reason: "He has it in writing at 189 from Sugar Fork. The cable and the breakers still make money at their numbers.",
        by: "renee",
      },
    ],
    expected: {
      rush: false,
      lines: [
        line("1   1    HOM3060M200PC         Load center 200A main breaker       189.00    189.00", "SQD-HOM3060M200PC", 1, { requestedPrice: 189, traits: ["below-floor"] }),
        line("2   8    HOM120                Breaker 1 pole 20A                    5.79     46.32", "SQD-HOM120", 8, { requestedPrice: 5.79 }),
        line("3   2    HOM230                Breaker 2 pole 30A                   12.10     24.20", "SQD-HOM230", 2, { requestedPrice: 12.1 }),
        line("4   60   SER 4/0-4/0-4/0-2/0   Aluminum service cable, per ft        3.79    227.40", "SWR-SER-4-0-4-0-4-0-2-0-AL", 60, { requestedPrice: 3.79 }),
        line("5   50   #6 bare solid         Copper ground wire, per ft            0.99     49.50", "SWR-BARE-6-SOL", 50, { requestedPrice: 0.99 }),
      ],
    },
  },
  {
    id: "RFQ-2045", channel: "text", from: { name: "Nate Abrams", email: "nate@ledgerocksigns.example" },
    customerId: "C-1172", owner: "tomas", subject: "Text: see pic attached", daysAgo: 0, time: "08:33",
    body: `hey Tomas see pic attached
need 2 of these
thx nate`,
    expected: {
      rush: false,
      lines: [line("need 2 of these", null, 2, { traits: ["ambiguous"] })],
    },
  },
  {
    id: "RFQ-2044", channel: "email", from: { name: "Greg Sato", email: "gsato@yaharavalleymed.example" },
    customerId: "C-1126", owner: "tomas", subject: "Quote request - 3 East refresh, WO 88214", daysAgo: 0, time: "08:19",
    body: `Good morning Tomas,

Please quote the following for the 3 East patient room refresh (work order 88214).

- Receptacle, hospital grade, 20A, white, Leviton 8300-W, qty 60. We paid 11.95 on the last wing and need to stay there.
- Switch, single pole, commercial, 20A, white, qty 24
- Wall plate, stainless, duplex, 1 gang, qty 60
- Wall plate, stainless, toggle, 1 gang, qty 24
- GFCI receptacle, 20A, tamper resistant, white, qty 6

Dock hours are 7 AM to 2 PM. A purchase order will be issued once this is approved.

Thank you,

Greg Sato
Facilities Coordinator, Plant Operations
Yahara Valley Medical Center
608-555-0152

CONFIDENTIALITY NOTICE: This e-mail, including any attachments, is for the sole use of the intended recipient(s) and may contain confidential or privileged information. Any unauthorized review, use, disclosure or distribution is prohibited. If you are not the intended recipient, please contact the sender by reply e-mail and destroy all copies of the original message.`,
    asks: [
      {
        text: "Receptacle, hospital grade, 20A, white, Leviton 8300-W, qty 60. We paid 11.95 on the last wing and need to stay there.",
        price: 11.95,
        reason: "One wing a quarter for the next year, 60 at a time. The plates and switches go out at full price.",
        by: "tomas",
      },
    ],
    expected: {
      rush: false,
      lines: [
        line("Receptacle, hospital grade, 20A, white, Leviton 8300-W, qty 60. We paid 11.95 on the last wing and need to stay there.", "LEV-8300-W", 60, { requestedPrice: 11.95, traits: ["below-floor"] }),
        line("Switch, single pole, commercial, 20A, white, qty 24", "LEV-1221-2W", 24),
        line("Wall plate, stainless, duplex, 1 gang, qty 60", "LEV-84003-40", 60),
        line("Wall plate, stainless, toggle, 1 gang, qty 24", "LEV-84001-40", 24),
        line("GFCI receptacle, 20A, tamper resistant, white, qty 6", "LEV-GFTR2-W", 6),
      ],
    },
  },
  {
    id: "RFQ-2042", channel: "email", from: { name: "Trent Colby", email: "trent.colby@brightmoorlighting.example" },
    customerId: null, owner: "renee", subject: "Quick question about your LED program", daysAgo: 0, time: "07:55",
    body: `Hi there,

I know you're busy so I'll keep this short. Distributors your size are leaving 8 to 12 points on the table with their legacy lighting lines, and I'd love to show you how our container pricing compares.

A few examples:

  2x4 selectable flat panel ........ $31.40   (MOQ 100)
  150W UFO high bay ................ $58.75   (MOQ 50)
  4 ft LED T8, type B .............. $2.65    (case of 25)

Do you have 15 minutes this week or next? I am happy to ship you two free samples.

Best,
Trent Colby
Regional Growth Manager
Brightmoor Lighting Group
312-555-0144

Not interested? Just reply "remove" and I won't reach out again.`,
    expected: { rush: false, lines: [] },
  },
  {
    id: "RFQ-2040", channel: "text", from: { name: "Beto Salinas", email: "beto@northcutrefrig.example" },
    customerId: "C-1096", owner: "renee", subject: "Text: 404a, and a question about the EPA card", daysAgo: 0, time: "07:15",
    body: `Hey its Beto at Northcut. Need 3 jugs of 404a and 1 448a
also 2 sporlan driers 3/8 sweat the 16 cu in ones and a sight glass 3/8 sweat
do you guys still have my 608 card on file or do I send it again? the new guy Danny is picking up and he doesnt have his yet`,
    quoted: { afterMinutes: 22, handlingSeconds: 165, by: "renee" },
    expected: {
      rush: false,
      lines: [
        line("3 jugs of 404a", "NRI-R404A-24", 3, { traits: ["slang", "partial"] }),
        line("1 448a", "NRI-R448A-25", 1, { traits: ["partial"] }),
        line("2 sporlan driers 3/8 sweat the 16 cu in ones", "SPO-C-163-S", 2),
        line("a sight glass 3/8 sweat", "SPO-SA-13S", 1),
      ],
    },
  },
  {
    id: "RFQ-2039", channel: "email", from: { name: "Cole Ransom", email: "cole.ransom@marchbankbuilders.example" },
    customerId: "C-1197", owner: "tomas", subject: "Tealbrook Dental Bldg B, two releases", daysAgo: 0, time: "06:48",
    body: `Tomas,

Job: Tealbrook Dental, Building B

Two drops on this one, please price both and send each one complete. My site is tight, I can't take half a load.

Release 1, need on site in 3 days
  20 sticks 3/8 all thread
  200 ea 3/8 hex nuts
  200 ea 3/8 x 1-1/2 fender washers
  40 beam clamps for 3/8 rod

Release 2, about 2 weeks out
  6 LED exit/emergency combos, red letters
  4 two head LED emergency lights
  24 2x4 LED flat panels, the selectable ones

PDF to my phone is fine, there's no printer in the trailer.

Cole Ransom
Superintendent
Marchbank Builders
608-555-0169`,
    expected: {
      rush: false,
      needByDays: 3,
      lines: [
        line("20 sticks 3/8 all thread", "DOT-ATR-038-10", 20, { traits: ["slang"] }),
        line("200 ea 3/8 hex nuts", "DOT-HN-038", 2, { traits: ["uom"] }),
        line("200 ea 3/8 x 1-1/2 fender washers", "DOT-FW-038-112", 2, { traits: ["uom"] }),
        line("40 beam clamps for 3/8 rod", "DOT-BC-038", 40),
        line("6 LED exit/emergency combos, red letters", "LIT-ECRG-RD-M6", 6),
        line("4 two head LED emergency lights", "LIT-ELM2L-UVOLT-LTP-M12", 4),
        line("24 2x4 LED flat panels, the selectable ones", "LIT-CPANL-2X4-ALO6-SWW7-M2", 24),
      ],
    },
  },
  {
    id: "RFQ-2038", channel: "email", from: { name: "Vern Tackett", email: "vern.tackett56@mailhaven.example" },
    customerId: "C-1180", owner: "janelle", subject: "PARTS", daysAgo: 0, time: "06:31",
    body: `JANELLE,

VERN TACKETT HERE. I NEED A 45/5 ROUND CAPACITOR 440 VOLT, A 2 POLE 30 AMP CONTACTOR WITH THE 24 VOLT COIL, TWO OF THE T1 PRO STATS AND A CASE OF 16X25X1 FILTERS MERV 8. WILL STOP BY AFTER COFFEE. PUT IT ON THE CARD LIKE ALWAYS.

VERN`,
    quoted: { afterMinutes: 41, handlingSeconds: 115, by: "janelle" },
    expected: {
      rush: false,
      lines: [
        line("A 45/5 ROUND CAPACITOR 440 VOLT", "PKD-TRCFD455", 1),
        line("A 2 POLE 30 AMP CONTACTOR WITH THE 24 VOLT COIL", "PKD-C230A", 1),
        line("TWO OF THE T1 PRO STATS", "HON-TH1110D2009", 2, { traits: ["partial", "slang"] }),
        line("A CASE OF 16X25X1 FILTERS MERV 8", "FLA-PL8-16251", 1, { traits: ["uom"] }),
      ],
    },
  },
  {
    id: "RFQ-2036", channel: "text", from: { name: "Kyle Amundson", email: "kyle@riverwardelectric.example" },
    customerId: "C-1211", owner: "janelle", subject: "Text: crew list, pickup 6:30", daysAgo: 0, time: "05:52",
    body: `Kyle A: who needs what, im texting janelle now
Big Mike: 2 rolls 12/2 romex and a roll of 14/2
Tanner: 10 siemens 20a singles. q120
Tanner: 2 of the siemens 20a arc faults
Big Mike: old work boxes single gang, like 25
Tanner: 6 bell boxes half inch gray n 6 blank covers for em
Kyle A: ok sending. Janelle its Riverward, i'll grab it at 630`,
    quoted: { afterMinutes: 16, handlingSeconds: 190, by: "janelle" },
    expected: {
      rush: false,
      lines: [
        line("2 rolls 12/2 romex", "SWR-NMB-12-2-250", 2, { traits: ["slang"] }),
        line("a roll of 14/2", "SWR-NMB-14-2-250", 1, { traits: ["partial", "slang"] }),
        line("10 siemens 20a singles. q120", "SIE-Q120", 10, { traits: ["slang"] }),
        line("2 of the siemens 20a arc faults", "SIE-QA120AFCN", 2, { traits: ["slang"] }),
        line("old work boxes single gang, like 25", "CAR-B114R", 25, { traits: ["slang"] }),
        line("6 bell boxes half inch gray", "HUB-5320-0", 6, { traits: ["slang"] }),
        line("6 blank covers for em", "HUB-5173-0", 6, { traits: ["partial"] }),
      ],
    },
  },
];
