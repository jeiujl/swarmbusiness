export const SITE = {
  name: "TextPilot",
  tagline: "Text it. Consider it done.",
  description:
    "TextPilot is an assistant that lives in your contacts. Text it like a friend and it books, reminds, splits the bill and remembers.",
  /** 555-01XX numbers are reserved for fiction, so nobody gets surprise texts. */
  phone: "+14155550132",
  phoneDisplay: "+1 (415) 555-0132",
  /** .example is reserved and never resolves. Swap in the real domain at launch. */
  email: "hello@textpilot.example",
} as const;
