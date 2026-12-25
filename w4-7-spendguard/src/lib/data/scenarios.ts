/**
 * The situations a presenter can call up by name. Each one is a scripted request in `incoming.ts`, listed here in the
 * order they arrive.
 */
export const SCENARIOS = [
  {
    key: "routine-renewal", entryKey: "github-december", label: "Routine renewal",
    watch: "A $40.00 subscription at its usual price passes by itself, at 99%.",
  },
  {
    key: "routine-purchase", entryKey: "stretch-wrap-december", label: "Routine order",
    watch: "Packing supplies from a known vendor, at the last price paid. Nobody needs to look at them.",
  },
  {
    key: "duplicate-credits", entryKey: "tokenquay-credits", label: "Duplicate from a new vendor",
    watch: "The same $4,800.00 of credits was bought from OpenAI three days ago. It goes to review at 62%.",
  },
  {
    key: "blocked-vendor", entryKey: "contact-list-december", label: "Blocked vendor",
    watch: "Marketing tries a vendor that was blocked in September. The rules deny it.",
  },
  {
    key: "split-purchase", entryKey: "tablets-savannah", label: "Split purchase",
    watch: "The second tablet order this morning. Each is just under $5,000, and together they pass the limit.",
  },
  {
    key: "price-jump", entryKey: "zendesk-december", label: "Price jump on a renewal",
    watch: "A subscription renews 41% above its usual price, because seats were added.",
  },
  {
    key: "gift-cards", entryKey: "dispatcher-gift-cards", label: "Gift cards",
    watch: "Gift cards are a blocked category, so the vendor and the amount make no difference.",
  },
  {
    key: "foreign-currency", entryKey: "descartes-december", label: "Invoice in Canadian dollars",
    watch: "The amount is converted before any limit is checked, and confidence drops by 2.",
  },
  {
    key: "lookalike-vendor", entryKey: "notlon-workspace", label: "Lookalike vendor",
    watch: "Notlon is one letter away from Notion, a vendor Marrowby already pays.",
  },
  {
    key: "out-of-scope", entryKey: "support-headsets", label: "Outside the agent's scope",
    watch: "The Support Ops Agent may buy software and phone services, not hardware.",
  },
  {
    key: "budget-review", entryKey: "indeed-december", label: "Over budget",
    watch: "A normal ad bill would push Recruiting past its December budget.",
  },
  {
    key: "two-approvers", entryKey: "laptops-january", label: "Needs two approvers",
    watch: "Above $10,000, one approval is not enough. Approve it, then switch reviewer and approve again.",
  },
  {
    key: "budget-stop", entryKey: "break-room-tables", label: "Far over budget",
    watch: "The office budget is already spent. At more than 25% over, the rules deny the purchase.",
  },
  {
    key: "low-confidence", entryKey: "webinar-transcript", label: "Small but uncertain",
    watch: "No rule objects to $38.00, but confidence is below 70%, so a person looks at it.",
  },
  {
    key: "resubmission", entryKey: "homepage-takeover-again", label: "Second try after a denial",
    watch: "Marisol denied this on Tuesday. It comes back smaller and just under the limit.",
  },
  {
    key: "hard-limit", entryKey: "reserved-databases", label: "Above the hard limit",
    watch: "Nothing above $25,000 can be approved here, whoever asks for it.",
  },
  {
    key: "off-hours", entryKey: "ads-evening", label: "After hours",
    watch: "An ordinary ad purchase, but submitted at 9:47 PM. That takes a person.",
  },
  {
    key: "frozen-agent", entryKey: "driver-courses-december", label: "Frozen agent",
    watch: "The Learning Agent was frozen on December 9, so even its usual renewal is denied.",
  },
] as const satisfies readonly { key: string; entryKey: string; label: string; watch: string }[];

export type Scenario = (typeof SCENARIOS)[number];
export type ScenarioKey = Scenario["key"];

export const SCENARIO_BY_KEY = Object.fromEntries(
  SCENARIOS.map((scenario) => [scenario.key, scenario]),
) as Record<ScenarioKey, Scenario>;
