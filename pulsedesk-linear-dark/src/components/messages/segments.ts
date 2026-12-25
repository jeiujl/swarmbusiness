/** How carriers cut a text into billable pieces, so the composer can say so before it is sent. */

/** Characters that fit in seven bits. One of anything else and the whole text drops to UCS-2. */
const GSM_BASIC = new Set(
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà",
);
/** These need an escape character in front, so they count twice. */
const GSM_EXTENDED = new Set("\f^{}\\[~]|€");

/** A text split in several pieces loses a few characters in each to the joining header. */
const LIMITS = {
  "GSM-7": { single: 160, joined: 153 },
  "UCS-2": { single: 70, joined: 67 },
} as const;

export interface SmsLength {
  /** Characters as the carrier counts them. */
  characters: number;
  /** Billed pieces. 0 for an empty text. */
  segments: number;
  encoding: keyof typeof LIMITS;
}

export function smsLength(text: string): SmsLength {
  const symbols = [...text];
  const encoding = symbols.every((char) => GSM_BASIC.has(char) || GSM_EXTENDED.has(char))
    ? "GSM-7"
    : "UCS-2";
  const widths = symbols.map((char) =>
    encoding === "GSM-7" ? (GSM_EXTENDED.has(char) ? 2 : 1) : char.length,
  );
  const characters = widths.reduce((sum, width) => sum + width, 0);
  const { single, joined } = LIMITS[encoding];
  if (characters <= single) return { characters, segments: characters > 0 ? 1 : 0, encoding };

  /* Packed one by one: an escaped character or half an emoji never straddles two pieces. */
  let segments = 1;
  let used = 0;
  for (const width of widths) {
    if (used + width > joined) {
      segments += 1;
      used = 0;
    }
    used += width;
  }
  return { characters, segments, encoding };
}
