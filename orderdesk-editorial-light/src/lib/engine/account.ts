import type { Section } from "@/lib/engine/layout";
import { signerIn } from "@/lib/engine/names";
import { plain } from "@/lib/engine/text";
import { isOurs } from "@/lib/ours";
import type { Customer, EngineInput, Ours } from "@/lib/types";

/** Works out which account a request comes from, and who sent it. */

export type MatchedBy = "Email domain" | "Signature" | "Company name in the text";

export interface AccountRead {
  customer: Customer | null;
  by: MatchedBy | null;
  contact: string | null;
}

const domainOf = (email: string | null | undefined) => email?.toLowerCase().split("@")[1] ?? "";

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
  if (!domain) return null;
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

/** Who signed it, by the first rows of the signature, and never the account itself. "Thanks, Renee" speaks to one of us. */
function signedName(raw: string, { signature }: Section, customers: Customer[], ours: Ours | undefined): string | null {
  return signerIn(
    signature.slice(0, 4).map(({ start, end }) => raw.slice(start, end)),
    (name) => customers.some((customer) => ` ${companyKey(customer.name)} `.includes(` ${companyKey(name)} `)),
    (name) => ours?.people.some((person) => wordsIn(person)[0] === plain(name)) ?? false,
  );
}

interface Writer {
  name: string | null;
  email: string | null;
}

/** The name we know them by: "Mike" of Dorsey Mechanical is Mike Alvarez. */
function knownAs({ name, email }: Writer, customer: Customer | null): string | null {
  const contacts = customer?.contacts ?? [];
  const byMail = contacts.find((contact) => contact.email.toLowerCase() === email?.toLowerCase());
  if (byMail) return byMail.name;
  const said = wordsIn(name ?? "");
  const byName = said.length > 0 ? contacts.filter((contact) => said.every((word) => wordsIn(contact.name).includes(word))) : [];
  return byName.length === 1 ? byName[0].name : name;
}

/** `own` are the messages we wrote ourselves. */
export function readAccount(input: EngineInput, sections: Section[], customers: Customer[], own: Set<Section>, ours: Ours | undefined): AccountRead {
  const { text: raw } = input;
  const theirs = sections.filter((section) => !own.has(section));
  const isTheir = (sender: Writer) => (sender.name !== null || sender.email !== null) && !isOurs(sender, ours);
  const from: Writer[] = input.from ? [{ name: input.from.name ?? null, email: input.from.email ?? null }] : [];
  const senders = [...from, ...theirs.map((section) => section.from).filter((sender) => sender !== null)].filter(isTheir);
  /** Everybody who wrote to us, the newest first. Under a message without a sender, the name it is signed with will do. */
  const writers = [
    ...from,
    ...theirs.map((section): Writer => ({ name: section.from?.name ?? signedName(raw, section, customers, ours), email: section.from?.email ?? null })),
  ].filter(isTheir);
  const slice = (rows: { start: number; end: number }[]) => rows.map((row) => raw.slice(row.start, row.end)).join("\n");

  const people = writers.map(({ name }) => name).filter((name) => name !== null);

  let customer: Customer | null = null;
  let by: MatchedBy | null = null;
  const found = (who: Customer | null, how: MatchedBy) => {
    if (who && !customer) [customer, by] = [who, how];
  };
  for (const { email } of senders) if (email) found(byMail(customers, email), "Email domain");
  // The sender's words come before those of anyone quoted below.
  for (const section of sections) if (!own.has(section) && section.signature.length > 0) found(bySignature(customers, slice(section.signature), people), "Signature");
  for (const { name } of senders) if (name) found(byName(customers, name) ?? bySignature(customers, name, people), "Signature");
  for (const section of sections) if (!own.has(section)) found(byName(customers, slice(section.request)), "Company name in the text");

  if (input.customerId !== undefined) {
    const chosen = customers.find((c) => c.id === input.customerId) ?? null;
    by = chosen && chosen === customer ? by : null;
    customer = chosen;
  }
  return { customer, by, contact: writers.map((writer) => knownAs(writer, customer)).find((name) => name !== null) ?? null };
}
