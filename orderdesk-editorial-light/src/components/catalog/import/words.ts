import { longDate } from "@/lib/format";
import type { HoldsFrom } from "@/lib/price-file";

/** "from February 1, 2027", with the last day too where the rows differ. */
export const holdWords = ({ first, last }: HoldsFrom): string =>
  first === last ? `from ${longDate(first)}` : `from ${longDate(first)}, some of it only from ${longDate(last)}`;
