import type { Rfq } from "@/lib/types";

/** STARTER ROWS. The dataset agent replaces this file with the full 18 requests. */
export const RFQS: Rfq[] = [
  {
    id: "RFQ-2041", channel: "email", from: { name: "Mike Dorsey", email: "mike@dorseymech.example" },
    customerId: "C-1042", owner: "renee", subject: "need a quote", daysAgo: 0, time: "07:42",
    body: "hey can you price these up\n\n12 QO120\n4 ea QO230\n\nthx\nMike",
    sample: { order: 1, title: "Starter sample", shows: "Exact part numbers" },
    expected: { rush: false, lines: [
      { text: "12 QO120", skuId: "SQD-QO120", qty: 12 },
      { text: "4 ea QO230", skuId: "SQD-QO230", qty: 4 },
    ] },
  },
];
