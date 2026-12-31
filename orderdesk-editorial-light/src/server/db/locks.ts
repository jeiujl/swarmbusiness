/**
 * How rows are held, for every place that does it.
 *
 * Whoever holds a row to change it takes this strength. A plain "for update" also
 * turns away every insert that points at the row, such as a line of the history of
 * a quote, and two calls that each wait for the other's row end in a deadlock. No
 * number that rows are pointed at by ever changes here, so nobody needs it.
 *
 * Rows are taken in this order, by every transaction that takes more than one:
 *
 *   1. the idempotency key
 *   2. the order
 *   3. the organization
 *   4. the quote
 *   5. its deliveries to the ERP
 *
 * Several rows of one table are taken in the order of their ids. The catalog, the
 * accounts and the margin rules are only written by whoever holds the organization.
 */
export const TO_CHANGE = "no key update";
