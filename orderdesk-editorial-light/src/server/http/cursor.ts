import { z } from "zod";
import { ApiProblem } from "@/server/http/problem";

/**
 * Lists are read a page at a time. A cursor marks the last row of a page, not a
 * page number, so rows added in the meantime never repeat or hide any.
 */

export const pageQuery = (most: number, usual: number) => ({
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(most)
    .default(usual)
    .meta({ description: `How many to return, ${most} at the most.` }),
  cursor: z
    .string()
    .max(500)
    .optional()
    .meta({ description: "next from the page before. Leave it out for the first page." }),
});

export const pageOf = <S extends z.ZodType>(item: S) =>
  z.strictObject({
    data: z.array(item),
    next: z
      .string()
      .nullable()
      .meta({ description: "Send this as cursor to get the next page. null on the last one." }),
  });

export type Cursor = (string | number)[];

const encode = (parts: Cursor): string => Buffer.from(JSON.stringify(parts)).toString("base64url");

/** What a cursor stands for, checked against the shape this list uses. */
export function readCursor<T extends z.ZodType<Cursor>>(
  cursor: string | undefined,
  shape: T,
): z.output<T> | null {
  if (cursor === undefined) return null;
  try {
    return shape.parse(JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")));
  } catch {
    throw new ApiProblem("validation-failed", "The cursor did not come from this list.", {
      errors: [{ path: "cursor", message: "Use next from the page before, unchanged" }],
    });
  }
}

/** Ask the database for limit + 1 rows. The extra one says whether there is another page. */
export function pageFrom<Row, Item>(
  rows: Row[],
  limit: number,
  cursorOf: (row: Row) => Cursor,
  itemOf: (row: Row) => Item,
): { data: Item[]; next: string | null } {
  const page = rows.slice(0, limit);
  return {
    data: page.map(itemOf),
    next: rows.length > limit ? encode(cursorOf(page[page.length - 1])) : null,
  };
}
