import type { ContactKind, Lexicon, TextConsent } from "@/lib/types";

/** What this contact is to the business: a lead, someone they already serve, or neither. */
export function kindLabel(
  kind: ContactKind,
  { customer, customerPlural }: Pick<Lexicon, "customer" | "customerPlural">,
  count: "one" | "many" = "one",
): string {
  const isOne = count === "one";
  if (kind === "lead") return isOne ? "Lead" : "Leads";
  if (kind === "other") return isOne ? "Not a lead" : "Not leads";
  // Nobody becomes a homeowner by hiring a roofer, so that word needs the general one.
  if (customer === "homeowner") return isOne ? "Existing customer" : "Existing customers";
  return `Existing ${isOne ? customer : customerPlural}`;
}

/** Why we may text this person, or that we may not. */
export const CONSENT: Record<TextConsent, { allowed: boolean; label: string; reason: string }> = {
  called_us: { allowed: true, label: "OK to text", reason: "They called first" },
  texted_us: { allowed: true, label: "OK to text", reason: "They texted first" },
  form_checkbox: { allowed: true, label: "OK to text", reason: "Ticked the box on the web form" },
  verbal: { allowed: true, label: "OK to text", reason: "Said yes on the phone" },
  opted_out: { allowed: false, label: "Do not text", reason: "Opted out of texts" },
};

/** A label from the lexicon inside a sentence: "Job value" becomes "job value", "RO total" stays. */
export function midSentence(label: string): string {
  return /^[A-Z][a-z]/.test(label) ? label[0].toLowerCase() + label.slice(1) : label;
}
