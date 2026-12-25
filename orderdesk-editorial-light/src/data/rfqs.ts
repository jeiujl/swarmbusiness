import type { Rfq } from "@/lib/types";
import { DAYS_05_08 } from "./rfqs/days-05-08";
import { DAYS_12_15 } from "./rfqs/days-12-15";
import { DAYS_19_22 } from "./rfqs/days-19-22";
import { DAYS_26_29 } from "./rfqs/days-26-29";
import { DAYS_33_43 } from "./rfqs/days-33-43";
import { LONG_LIST } from "./rfqs/long-list";
import { SAMPLES } from "./rfqs/samples";
import { TODAY } from "./rfqs/today";
import { YESTERDAY } from "./rfqs/yesterday";

/**
 * Forty-three days of mail, newest first. Every message was written by hand and
 * no sender is real. `expected` is the answer key: what a careful counter person
 * would enter, including "ask them" where that is the honest answer.
 */
export const RFQS: Rfq[] = [
  ...SAMPLES,
  ...TODAY,
  ...YESTERDAY,
  LONG_LIST,
  ...DAYS_05_08,
  ...DAYS_12_15,
  ...DAYS_19_22,
  ...DAYS_26_29,
  ...DAYS_33_43,
].sort((a, b) => b.id.localeCompare(a.id));
