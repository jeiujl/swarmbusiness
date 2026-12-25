import type { TableId } from "../../types";
import { SCHEMAS } from "../schema";
import type { ProblemLog } from "./problems";
import type { ReadRow } from "./rows";

/** Hands out each id once. An id the file gives twice is a mistake. One made from a name is not. */
export class IdRegister {
  readonly #table: TableId;
  readonly #problems: ProblemLog;
  readonly #rows = new Map<string, number>();

  constructor(table: TableId, problems: ProblemLog) {
    this.#table = table;
    this.#problems = problems;
  }

  /** False when the row cannot be told apart from an earlier one. */
  claim({ file, row, cells, hasOwnId }: ReadRow): boolean {
    const wanted = String(cells.id ?? "");
    const earlier = this.#rows.get(wanted);
    if (earlier !== undefined && hasOwnId) {
      this.#problems.add(
        {
          severity: "error",
          message: "This id is used twice.",
          fix: "Give every row its own id, or leave the column out.",
        },
        { file, row, value: `${wanted}, also in row ${earlier}` },
        "id",
      );
      return false;
    }
    cells.id = this.#free(wanted);
    this.#rows.set(cells.id, row);
    return true;
  }

  #free(wanted: string): string {
    if (wanted !== "" && !this.#rows.has(wanted)) return wanted;
    /* A name in another script leaves nothing for an id. */
    const base = wanted || SCHEMAS[this.#table].singular.replace(/ /g, "-");
    let n = 2;
    while (this.#rows.has(`${base}-${n}`)) n++;
    return `${base}-${n}`;
  }
}
