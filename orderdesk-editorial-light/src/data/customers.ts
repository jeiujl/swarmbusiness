import type { Customer } from "@/lib/types";

/** STARTER ROWS. The dataset agent replaces this file. */
export const CUSTOMERS: Customer[] = [
  {
    id: "C-1042", name: "Dorsey Mechanical", trade: "HVAC contractor", tier: "contract",
    contacts: [{ name: "Mike Dorsey", email: "mike@dorseymech.example", phone: "815-555-0113" }],
    domains: ["dorseymech.example"], branch: "RFD", terms: "Net 30", taxExempt: true,
    address: ["Dorsey Mechanical", "2214 Kilburn Avenue", "Rockford, IL 61101"], lastPaid: {},
  },
];
