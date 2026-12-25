import type { TableChange } from "@/lib/data/import";
import { changeInShort } from "@/lib/data/import/summary";
import { SCHEMAS } from "@/lib/data/schema";
import * as format from "@/lib/format";

const HEAD = "pb-1.5 align-bottom text-caption font-medium text-ink-2";
const CELL = "py-2.5 align-top";

/** Every table with its rows now and after the import, also those that stay. */
export function ReviewChanges({ changes }: { changes: TableChange[] }) {
  return (
    <section>
      <h3 className="text-title">What will change</h3>
      <table className="mt-2 w-full">
        <thead>
          <tr className="border-b border-ink">
            <th scope="col" className={`${HEAD} text-left`}>
              Table
            </th>
            <th scope="col" className={`${HEAD} w-16 text-right md:w-20`}>
              Now
            </th>
            <th scope="col" className={`${HEAD} w-16 text-right md:w-20`}>
              After
            </th>
            <th scope="col" className={`${HEAD} pl-10 text-left max-md:hidden md:w-[58%]`}>
              What happens
            </th>
          </tr>
        </thead>
        <tbody>
          {changes.map((change) => {
            const { table, before, after, notes } = change;
            const happens = [changeInShort(change), ...notes].join(" ");
            return (
              <tr key={table} className="border-b">
                <th scope="row" className={`${CELL} text-left font-medium`}>
                  {SCHEMAS[table].label}
                  <span className="block font-normal text-ink-2 md:hidden">{happens}</span>
                </th>
                <td className={`${CELL} figure text-right text-ink-2`}>{format.integer(before)}</td>
                <td className={`${CELL} figure text-right font-medium`}>{format.integer(after)}</td>
                <td className={`${CELL} pl-10 text-ink-2 max-md:hidden`}>{happens}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
