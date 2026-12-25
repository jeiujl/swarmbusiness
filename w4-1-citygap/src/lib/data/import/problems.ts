/** Errors keep a row out. Warnings point at something worth checking, and the row is used. */
export type Severity = "error" | "warning";

/** What is wrong and how to put it right, in words for the person who owns the file. */
export interface Issue {
  severity: Severity;
  message: string;
  fix?: string;
}

export interface ProblemPlace {
  file: string;
  /** The row as a spreadsheet numbers it, or the position of the record in a JSON list. */
  row: number;
  /** What the cell holds. */
  value?: string;
}

/** The same problem in the same column, once, with the rows it occurs in. */
export interface Problem extends Issue {
  /** The column name of the schema. Missing when the whole row or file is meant. */
  column?: string;
  count: number;
  places: ProblemPlace[];
}

/** A broken file can have a problem in every row, so only the first places are kept. */
const MAX_PLACES = 100;

export class ProblemLog {
  readonly #problems = new Map<string, Problem>();

  add(issue: Issue, place?: ProblemPlace, column?: string): void {
    const key = [issue.severity, column, issue.message].join("\n");
    let problem = this.#problems.get(key);
    if (!problem) this.#problems.set(key, (problem = { ...issue, column, count: 0, places: [] }));
    problem.count++;
    if (place && problem.places.length < MAX_PLACES) problem.places.push(place);
  }

  /** Errors first, then what occurs most often. */
  list(): Problem[] {
    return [...this.#problems.values()].sort(
      (a, b) => Number(a.severity === "warning") - Number(b.severity === "warning") || b.count - a.count,
    );
  }
}
