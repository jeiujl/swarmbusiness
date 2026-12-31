/**
 * The customer's own headings over their lists: "Panel A", "Release 2, about 2
 * weeks out". The order and the quote both ask here where one stands.
 */

interface Headed {
  under?: string;
}

/** Over lines that stand under none, after lines that do. */
const NO_LONGER = "Other items";

/** For each line the heading that goes above it, or null. None at all where every line would stand under the same one. */
export function headingsOver(lines: Headed[]): (string | null)[] {
  if (new Set(lines.map(({ under }) => under)).size < 2) return lines.map(() => null);
  return lines.map(({ under }, i) => {
    const above = lines[i - 1]?.under;
    if (under === above) return null;
    return under ?? NO_LONGER;
  });
}
