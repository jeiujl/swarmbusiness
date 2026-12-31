import { plain } from "@/lib/engine/text";
import type { Ours } from "@/lib/types";

/** Tells who is one of us, so that our own replies in a thread are never read as an order. */

/** Mailboxes anybody can have. Sharing one makes nobody one of us. */
const FREE_MAIL =
  /^(?:gmail|googlemail|outlook|hotmail|live|msn|yahoo|ymail|rocketmail|aol|icloud|me|mac|proton|protonmail|pm|gmx|mail|zoho|fastmail|hey|comcast|xfinity|att|sbcglobal|bellsouth|verizon|charter|spectrum|cox|earthlink|frontier|frontiernet|centurylink|windstream|juno|netzero|tds|mchsi|excite)\.(?:com|net|me|org|us|ca|mx|de|co\.uk|com\.mx)$/;

const domainOf = (email: string) => email.toLowerCase().split("@")[1]?.trim() ?? "";

/** What our own addresses and the names of our people come to. A free mailbox counts as a whole address. */
export function oursFrom(addresses: string[], people: string[]): Ours {
  const domains = addresses.map((address) => (FREE_MAIL.test(domainOf(address)) ? address.trim().toLowerCase() : domainOf(address)));
  return { domains: [...new Set(domains.filter(Boolean))], people };
}

const wordsIn = (name: string): string[] => plain(name).match(/[a-z]{2,40}/g) ?? [];

/** By the address, or by the name alone: phones and mail programs often show nothing else. */
export function isOurs(sender: { name?: string | null; email?: string | null } | null, ours: Ours | undefined): boolean {
  if (!sender || !ours) return false;
  const email = sender.email?.trim().toLowerCase() ?? "";
  const domain = domainOf(email);
  const inside = (known: string) => !FREE_MAIL.test(known) && (domain === known || domain.endsWith(`.${known}`));
  if (domain && ours.domains.some((known) => (known.includes("@") ? known.toLowerCase() === email : inside(known.toLowerCase())))) return true;
  const said = wordsIn(sender.name ?? "");
  return ours.people.some((person) => {
    const name = wordsIn(person);
    // Half a name could be anybody's.
    return name.length > 1 && name.every((word) => said.includes(word));
  });
}
