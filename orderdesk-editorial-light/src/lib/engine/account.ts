import { DEFAULT_BRAND } from "@/data/company";
import type { Section } from "@/lib/engine/layout";
import type { Sender } from "@/lib/engine/messages";
import { plain } from "@/lib/engine/text";
import type { Customer, EngineInput } from "@/lib/types";

/** Works out which account a request comes from, and who sent it. */

export type MatchedBy = "Email domain" | "Signature" | "Company name in the text";

export interface AccountRead {
  customer: Customer | null;
  by: MatchedBy | null;
  contact: string | null;
}

const OURS = DEFAULT_BRAND.email.split("@")[1];
const domainOf = (email: string | null | undefined) => email?.toLowerCase().split("@")[1] ?? "";
export const isOurs = (sender: Sender | null) => domainOf(sender?.email) === OURS;

const digits = (text: string) => text.replace(/\D/g, "");
const LEGAL = /\b(?:inc|llc|l l c|corp|corporation|co|company|ltd|the|and|of)\b/g;

/** "Dorsey Mechanical, Inc." and "dorsey mechanical" are one name. */
export const companyKey = (name: string): string =>
  plain(name).replace(/&/g, " and ").replace(/[^a-z\d]{1,40}/g, " ").replace(LEGAL, " ").replace(/ {2,}/g, " ").trim();

/** The only account a test holds for. Two that fit are as good as none. */
function only(customers: Customer[], fits: (customer: Customer) => boolean): Customer | null {
  const found = customers.filter(fits);
  return found.length === 1 ? found[0] : null;
}

function byMail(customers: Customer[], email: string): Customer | null {
  const domain = domainOf(email);
  if (!domain || domain === OURS) return null;
  const inside = (known: string) => domain === known || domain.endsWith(`.${known}`);
  return (
    only(customers, (c) => c.contacts.some((contact) => contact.email.toLowerCase() === email.toLowerCase())) ??
    only(customers, (c) => c.domains.some((known) => inside(known.toLowerCase())))
  );
}

/** The account whose name stands in a text. A longer name wins over one it contains. */
function byName(customers: Customer[], text: string): Customer | null {
  const words = ` ${companyKey(text)} `;
  const found = customers.filter((c) => companyKey(c.name).length > 3 && words.includes(` ${companyKey(c.name)} `));
  const longest = found.sort((a, b) => companyKey(b.name).length - companyKey(a.name).length)[0];
  const distinct = found.filter((c) => !companyKey(longest.name).includes(companyKey(c.name)));
  return longest && distinct.length === 0 ? longest : null;
}

const wordsIn = (name: string): string[] => plain(name).match(/[a-z]{2,40}/g) ?? [];
/** "Gary", "G. Lindqvist" and "Lindqvist, Gary" may all be Gary Lindqvist. */
const mayBe = (name: string, contact: string) => wordsIn(contact).some((word) => wordsIn(name).includes(word));

/** `people` are the names it is signed with. A phone number passes from hand to hand, so somebody else's says nothing. */
function bySignature(customers: Customer[], text: string, people: string[]): Customer | null {
  const numbers = (text.match(/\(?\d{3}\)?[ .-]{0,2}\d{3}[ .-]?\d{4}/g) ?? []).map(digits);
  const named = plain(text);
  const isTheirs = (contact: Customer["contacts"][number]) => people.length === 0 || people.some((name) => mayBe(name, contact.name));
  return (
    only(customers, (c) => c.contacts.some((contact) => named.includes(contact.email.toLowerCase()))) ??
    byName(customers, text) ??
    only(customers, (c) => c.contacts.some((contact) => numbers.includes(digits(contact.phone).slice(-10)) && isTheirs(contact))) ??
    only(customers, (c) => c.contacts.some((contact) => contact.name.includes(" ") && ` ${named.replace(/[^a-z\d]{1,40}/g, " ")} `.includes(` ${plain(contact.name)} `)))
  );
}

/** A person's name standing on a row of its own at the top of a signature. */
function signedName(raw: string, sections: Section[]): string | null {
  for (const { signature } of sections) {
    for (const row of signature.slice(0, 3)) {
      const text = raw.slice(row.start, row.end).replace(/^[-~\s]{1,4}/, "");
      const after = /^(?:thanks|thank you|thx|regards|best|cheers|gracias)[,!. -]{1,4}([A-Z][a-z]{1,20}(?: [A-Z][A-Za-z.'-]{0,20}){0,2})[.,]?$/.exec(text);
      if (after) return after[1];
      if (/^[A-Z][A-Za-z.'-]{1,20}(?: [A-Z][A-Za-z.'-]{0,20}){0,2},?$/.test(text) && !/^(?:thanks|thank you|thx|regards|best|sincerely|cheers|sent|gracias|saludos)\b/i.test(text)) {
        return text.replace(/,$/, "");
      }
    }
  }
  return null;
}

export function readAccount(input: EngineInput, sections: Section[], customers: Customer[]): AccountRead {
  const { text: raw } = input;
  const senders = [
    ...(input.from ? [{ name: input.from.name ?? null, email: input.from.email ?? null }] : []),
    ...sections.map((section) => section.from).filter((from) => from !== null),
  ].filter((sender) => !isOurs(sender));
  const slice = (rows: { start: number; end: number }[]) => rows.map((row) => raw.slice(row.start, row.end)).join("\n");

  const signed = signedName(raw, sections);
  const people = [...senders.map(({ name }) => name), signed].filter((name) => name !== null);

  let customer: Customer | null = null;
  let by: MatchedBy | null = null;
  const found = (who: Customer | null, how: MatchedBy) => {
    if (who && !customer) [customer, by] = [who, how];
  };
  for (const { email } of senders) if (email) found(byMail(customers, email), "Email domain");
  // The sender's words come before those of anyone quoted below.
  for (const section of sections) if (!isOurs(section.from) && section.signature.length > 0) found(bySignature(customers, slice(section.signature), people), "Signature");
  for (const { name } of senders) if (name) found(byName(customers, name) ?? bySignature(customers, name, people), "Signature");
  for (const section of sections) if (!isOurs(section.from)) found(byName(customers, slice(section.request)), "Company name in the text");

  if (input.customerId !== undefined) {
    const chosen = customers.find((c) => c.id === input.customerId) ?? null;
    by = chosen && chosen === customer ? by : null;
    customer = chosen;
  }
  const mail = senders.find((sender) => sender.email)?.email?.toLowerCase();
  const known = customer?.contacts.find((contact) => contact.email.toLowerCase() === mail);
  return { customer, by, contact: known?.name ?? senders.find((sender) => sender.name)?.name ?? signed };
}
