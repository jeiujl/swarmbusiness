import type { LedgerEntry } from "../entry";
import { approvedBy, bills, deniedBy, orders, renewals } from "./helpers";

const SUBSCRIPTIONS = [
  ...renewals(
    {
      key: "samsara", agent: "fleet-ops", vendor: "samsara", category: "saas",
      item: "Samsara trackers and cameras, 96 trucks", itemKey: "samsara-fleet", amountCents: 3_168_00, cycle: "monthly",
      justification: "Monthly charge at $33 a truck. No trucks were added or sold.",
    },
    [
      {
        at: "2026-07-20 09:24",
        verdicts: [approvedBy("marisol-vega", "2026-07-20 13:12", "96 trucks at the contract price.")],
      },
      {
        at: "2026-08-20 09:21",
        verdicts: [approvedBy("marisol-vega", "2026-08-20 10:47", "Same as July. This should not need a person.")],
      },
      "2026-09-21 09:26",
      "2026-10-20 09:22",
      "2026-11-20 09:25",
    ],
  ),
  ...renewals(
    {
      key: "dat", agent: "fleet-ops", vendor: "dat", category: "saas",
      item: "DAT One load board, 3 seats", itemKey: "dat-one", amountCents: 957_00, cycle: "monthly",
      justification: "Monthly renewal for the desk that finds return loads.",
    },
    ["2026-07-28 08:39", "2026-08-28 08:42", "2026-09-28 08:38", "2026-10-28 08:43", "2026-11-30 08:40"],
  ),
];

const TABLET_LINES = bills(
  {
    key: "verizon", agent: "fleet-ops", vendor: "verizon", category: "telecom",
    item: "Data lines for truck tablets", itemKey: "verizon-tablet-lines",
  },
  [
    {
      at: "2026-07-08 10:55", amountCents: 1_187_42,
      justification: "62 lines in June. Nobody went over the data plan.",
    },
    {
      at: "2026-08-10 10:51", amountCents: 1_203_16,
      justification: "Two lines were added in July for the Savannah day cabs.",
    },
    {
      at: "2026-09-08 10:57", amountCents: 1_198_55,
      justification: "64 lines in August, with $4.61 less in overage than July.",
    },
    {
      at: "2026-10-08 10:53", amountCents: 1_214_37,
      justification: "September lines, plus one replacement SIM card.",
    },
    {
      at: "2026-11-09 10:49", amountCents: 1_226_81,
      justification: "Drivers downloaded offline maps for the new Buffalo routes in October.",
    },
    {
      at: "2026-12-08 10:54", amountCents: 1_231_04,
      justification: "65 lines in November.",
    },
  ],
);

const PALLETS = { vendor: "swatara", category: "hardware", itemKey: "recycled-pallets" } as const;

const ORDERS = orders("fleet-ops", [
  {
    key: "trailer-tires-july", at: "2026-07-14 09:38",
    vendor: "goodyear", category: "hardware", item: "Trailer tires, 8", itemKey: "trailer-tires", amountCents: 3_349_20,
    justification: "Two trailers failed inspection on tread. $418.65 a tire on the fleet account.",
    verdicts: [
      approvedBy("ifeoma-okafor", "2026-07-14 11:15", "The inspection sheets match, and so does the fleet price."),
    ],
  },
  {
    key: "pallets-july", at: "2026-07-16 10:02", ...PALLETS, item: "Recycled pallets, 60", amountCents: 870_00,
    justification: "Our usual yard is out until August. These are $14.50 each, delivered tomorrow.",
    verdicts: [
      approvedBy(
        "ifeoma-okafor", "2026-07-16 13:25",
        "Fine for one load. I have asked them for a W-9 and proof of insurance.",
      ),
    ],
  },
  {
    key: "brake-service", at: "2026-07-23 14:09",
    vendor: "ryder", category: "contractors", item: "Trailer brake service, 3 units", itemKey: "trailer-brake-service",
    amountCents: 1_284_75,
    justification: "Trailers 114, 131 and 152 are due this month, at $428.25 each.",
  },
  {
    key: "shop-supplies", at: "2026-08-05 11:36",
    vendor: "grainger", category: "hardware", item: "Shop gloves and spill pads", itemKey: "shop-gloves-spill-pads",
    amountCents: 318_42,
    justification: "The Carlisle shop used the last spill pads on the August 3 diesel leak.",
  },
  {
    key: "drive-tires-august", at: "2026-08-11 10:17",
    vendor: "goodyear", category: "hardware", item: "Drive tires, 8", itemKey: "drive-tires", amountCents: 4_659_20,
    justification: "Tractor 27 needs a full set on the drive axles before the Labor Day loads.",
    verdicts: [
      approvedBy("ifeoma-okafor", "2026-08-11 13:40", "Inspection sheet attached, eight tires at $582.40. Go ahead."),
    ],
  },
  {
    key: "pallets-august", at: "2026-08-19 09:44", ...PALLETS, item: "Recycled pallets, 80", amountCents: 1_160_00,
    justification: "Back-to-school freight needs 80. Same $14.50 as last time.",
  },
  {
    key: "reefer-repair", at: "2026-08-28 13:40",
    vendor: "ryder", category: "contractors", item: "Refrigeration unit repair, 2 trailers", itemKey: "reefer-unit-repair",
    amountCents: 1_746_00,
    justification: "Both units fail to hold 34 degrees, and they carry produce on Monday.",
    verdicts: [
      approvedBy(
        "marisol-vega", "2026-08-28 15:12",
        "Over the August budget because of the tires. The produce cannot wait for September.",
      ),
    ],
  },
  {
    key: "ratchet-straps", at: "2026-09-10 13:56",
    vendor: "grainger", category: "hardware", item: "Ratchet straps, 40", itemKey: "ratchet-straps", amountCents: 854_00,
    justification: "Drivers turned in 37 frayed straps at the September safety check.",
  },
  {
    key: "pallets-september", at: "2026-09-22 10:08", ...PALLETS, item: "Recycled pallets, 70", amountCents: 1_015_00,
    justification: "The yard is down to 25, and the paper mill loads need them on Thursday.",
  },
  {
    key: "trailer-tires-september", at: "2026-09-29 11:49",
    vendor: "goodyear", category: "hardware", item: "Trailer tires, 8", itemKey: "trailer-tires", amountCents: 3_349_20,
    justification: "Trailers 118 and 140 are at the wear limit before winter. Price has not moved since July.",
  },
  {
    key: "fuel-cards", at: "2026-10-07 14:55",
    vendor: "fuelspar", category: "gift-cards", item: "Prepaid fuel cards, 10", itemKey: "prepaid-fuel-cards",
    amountCents: 1_000_00,
    justification: "Ten $100 cards for the new drivers until their company cards arrive.",
  },
  {
    key: "dock-scanners", at: "2026-10-13 10:12",
    vendor: "cdw", category: "hardware", item: "Zebra TC22 scanners, 3", itemKey: "zebra-tc22", amountCents: 3_211_56,
    justification: "Three dock leads share one scanner. $1,070.52 each.",
  },
  {
    key: "scanner-accessories", at: "2026-10-13 15:47",
    vendor: "cdw", category: "hardware", item: "Charging cradles and spare batteries for scanners",
    itemKey: "scanner-cradles-batteries", amountCents: 1_148_40,
    justification: "Goes with this morning's scanners.",
  },
  {
    key: "scanner-service", at: "2026-10-14 09:20",
    vendor: "cdw", category: "hardware", item: "3-year service plan for 3 scanners", itemKey: "scanner-service-plan",
    amountCents: 987_00,
    justification: "Covers drops and cracked screens on the scanners ordered yesterday.",
  },
  {
    key: "pallets-october", at: "2026-10-21 09:57", ...PALLETS, item: "Recycled pallets, 80", amountCents: 1_160_00,
    justification: "Last order before peak season. 80 fit in one truck.",
  },
  {
    key: "winter-check", at: "2026-11-05 10:40",
    vendor: "ryder", category: "contractors", item: "Winter check, 12 trailers", itemKey: "trailer-winter-check",
    amountCents: 1_674_00,
    justification: "Air lines, lights and door seals on the 12 trailers that run to Buffalo.",
  },
  {
    key: "tire-chains", at: "2026-11-11 14:23",
    vendor: "grainger", category: "hardware", item: "Tire chains, 6 sets", itemKey: "tire-chains", amountCents: 1_107_60,
    justification: "New York can require chains on I-90 in heavy snow. Six tractors have none.",
  },
  {
    key: "pallets-november", at: "2026-11-18 10:34", ...PALLETS, item: "Recycled pallets, 75", amountCents: 1_087_50,
    justification: "Covers the two weeks around Thanksgiving, when the yard closes.",
  },
  {
    key: "tire-chains-again", at: "2026-11-23 09:51",
    vendor: "grainger", category: "hardware", item: "Tire chains, 4 sets", itemKey: "tire-chains", amountCents: 738_40,
    justification: "Four more tractors move to the Buffalo route next week.",
    verdicts: [
      approvedBy("ifeoma-okafor", "2026-11-23 11:08", "A real second order. Wendell sent me the four tractor numbers."),
    ],
  },
  {
    key: "drive-tires-november", at: "2026-11-24 13:12",
    vendor: "goodyear", category: "hardware", item: "Drive tires, 6", itemKey: "drive-tires-6", amountCents: 3_539_40,
    justification: "Replaces the worst six drive tires from the November inspection, at $589.90 each.",
  },
  {
    key: "dock-lights-unlisted", at: "2026-12-03 14:20",
    vendor: "dockmoss", category: "hardware", item: "Dock lights and wheel chocks, 4 sets",
    itemKey: "dock-lights-and-chocks", amountCents: 1_284_00,
    justification: "Docks 6 to 9 in Carlisle have no working lights, and this supplier can ship today.",
    verdicts: [
      deniedBy(
        "ifeoma-okafor", "2026-12-03 16:05",
        "Buy these from Grainger. We have an account there and they stock both items.",
      ),
    ],
  },
  {
    key: "dock-lights-approved", at: "2026-12-04 10:12",
    vendor: "grainger", category: "hardware", item: "Dock lights and wheel chocks, 4 sets",
    itemKey: "dock-lights-and-chocks", amountCents: 1_104_00,
    justification: "Same four docks, now from Grainger as Ifeoma asked. $180 less.",
    verdicts: [
      approvedBy("ifeoma-okafor", "2026-12-04 11:24", "Yes, this is the order I asked for."),
    ],
  },
  {
    key: "steer-tires", at: "2026-12-16 10:55",
    vendor: "goodyear", category: "hardware", item: "Steer tires, 6", itemKey: "steer-tires", amountCents: 5_238_60,
    justification: "Tractors 12, 31 and 44 are close to the legal tread limit in front. $873.10 a tire.",
  },
  {
    key: "tablets-carlisle", at: "2026-12-17 09:52",
    vendor: "cdw", category: "hardware", item: "Galaxy Tab Active5 tablets with cases for Carlisle, 7",
    itemKey: "tablet-kit-active5-case", amountCents: 4_914_63,
    justification: "Replaces the cracked tablets in seven day cabs. $649.99 each, plus a $52.10 case.",
  },
]);

export const FLEET_OPS: readonly LedgerEntry[] = [...SUBSCRIPTIONS, ...TABLET_LINES, ...ORDERS];
