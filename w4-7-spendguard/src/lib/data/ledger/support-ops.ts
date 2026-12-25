import type { LedgerEntry } from "../entry";
import { approvedBy, bills, deniedBy, orders, renewals } from "./helpers";

const SUBSCRIPTIONS = [
  ...renewals(
    {
      key: "zendesk", agent: "support-ops", vendor: "zendesk", category: "saas",
      item: "Zendesk Suite Team, 22 agents", itemKey: "zendesk-suite-team", amountCents: 1_518_00, cycle: "monthly",
      justification: "Monthly renewal. 22 people answered tickets this month.",
    },
    ["2026-07-20 08:44", "2026-08-19 08:47", "2026-09-18 08:43", "2026-10-19 08:46", "2026-11-19 08:45"],
  ),
  ...renewals(
    {
      key: "ringcentral", agent: "support-ops", vendor: "ringcentral", category: "telecom",
      item: "RingCentral Advanced, 26 lines", itemKey: "ringcentral-advanced", amountCents: 910_00, cycle: "monthly",
      justification: "Monthly charge for the support and dispatch phone lines.",
    },
    [
      "2026-07-06 08:55", "2026-08-05 08:58", "2026-09-04 08:54",
      "2026-10-05 08:57", "2026-11-05 08:53", "2026-12-04 08:56",
    ],
  ),
];

/** Each delivery sends two or three texts, and the balance is topped up by hand. */
const DELIVERY_TEXTS = bills(
  {
    key: "twilio", agent: "support-ops", vendor: "twilio", category: "telecom",
    item: "Balance for delivery texts", itemKey: "twilio-balance",
  },
  [
    {
      at: "2026-07-14 13:16", amountCents: 600_00,
      justification: "Texts use about $30 a working day and the balance is $112.",
    },
    {
      at: "2026-08-12 13:09", amountCents: 600_00,
      justification: "$95 left after 71,000 texts in July.",
    },
    {
      at: "2026-09-03 13:22", amountCents: 700_00,
      justification: "A new text goes out when a driver is 30 minutes away, so volume is up.",
    },
    {
      at: "2026-10-01 13:11", amountCents: 700_00,
      justification: "September used $655. This covers October.",
    },
    {
      at: "2026-10-29 13:27", amountCents: 750_00,
      justification: "Peak season starts on Monday and should add about a tenth.",
    },
    {
      at: "2026-11-18 20:52", amountCents: 750_00,
      justification: "$19 left tonight. Delivery texts stop when it reaches zero.",
      verdicts: [
        approvedBy(
          "marisol-vega", "2026-11-19 08:12",
          "Texts nearly stopped overnight. Luis, please set the low-balance alert to $200.",
        ),
      ],
    },
    {
      at: "2026-12-07 13:14", amountCents: 750_00,
      justification: "Friday was the busiest day of the year so far, with 4,600 texts.",
    },
    {
      at: "2026-12-16 13:08", amountCents: 750_00,
      justification: "$64 left, and the two busiest delivery days of December are tomorrow and Friday.",
    },
    {
      at: "2026-12-17 09:44", amountCents: 750_00,
      justification: "The balance still shows $41, so yesterday's top-up may not have gone through.",
    },
  ],
);

const ORDERS = orders("support-ops", [
  {
    key: "desk-phones", at: "2026-08-21 10:31",
    vendor: "ringcentral", category: "telecom", item: "Desk phones for claims, 4", itemKey: "desk-phone",
    amountCents: 556_00,
    justification: "Two new claims desks, and two phones whose screens have failed.",
  },
  {
    key: "call-transcription", at: "2026-10-08 11:12",
    vendor: "voxlark", category: "saas", item: "Call transcription, 20 seats", itemKey: "call-transcription",
    amountCents: 580_00, cycle: "monthly",
    justification: "Agents spend ten minutes writing up each claims call. This does it for them.",
    verdicts: [
      deniedBy(
        "marisol-vega", "2026-10-08 16:10",
        "Our phone plan already transcribes calls. Luis will switch it on this week.",
      ),
    ],
  },
  {
    key: "remote-desktop-keys", at: "2026-11-24 14:39",
    vendor: "keyharrow", category: "saas", item: "Remote desktop license keys, 5", itemKey: "remote-desktop-keys",
    amountCents: 245_00,
    justification: "Five agents work from home on Friday and need to reach their desk computers.",
  },
]);

export const SUPPORT_OPS: readonly LedgerEntry[] = [...SUBSCRIPTIONS, ...DELIVERY_TEXTS, ...ORDERS];
