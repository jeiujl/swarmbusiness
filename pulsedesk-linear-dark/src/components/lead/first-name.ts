/**
 * What to call somebody in a text, or null when all we have is what the phone showed
 * ("Wireless Caller", "Scottsdale, AZ") or a note about them ("Wants a full repaint").
 */
export function knownFirstName(name: string): string | null {
  const [who, ...rest] = name.trim().split(/,\s*/);
  if (/^[A-Z]{2}$/.test(rest[0] ?? "") || /^wireless caller$/i.test(who)) return null;
  const words = who.split(/\s+/);
  const isNote = words.length > 1 && /^\p{Ll}/u.test(words[words.length - 1]);
  return isNote || !words[0] ? null : words[0];
}
