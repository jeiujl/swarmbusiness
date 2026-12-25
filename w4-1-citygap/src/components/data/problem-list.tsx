"use client";

import { CircleAlert, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { TextButton } from "@/components/ui";
import type { Problem, ProblemPlace } from "@/lib/data/import";
import * as format from "@/lib/format";

/** Problems by severity, each with the rows it occurs in. */
export function ProblemList({
  problems,
  severalFiles,
}: {
  problems: Problem[];
  severalFiles: boolean;
}) {
  const errors = problems.filter(({ severity }) => severity === "error");
  const warnings = problems.filter(({ severity }) => severity === "warning");
  return (
    <>
      {errors.length > 0 ? (
        <Group title="Errors" note="These rows are left out." problems={errors} severalFiles={severalFiles} />
      ) : null}
      {warnings.length > 0 ? (
        <Group
          title="Worth a check"
          note="These rows are used."
          problems={warnings}
          severalFiles={severalFiles}
        />
      ) : null}
    </>
  );
}

function Group({
  title,
  note,
  problems,
  severalFiles,
}: {
  title: string;
  note: string;
  problems: Problem[];
  severalFiles: boolean;
}) {
  return (
    <div className="mt-4">
      <h4 className="font-medium">
        {title} <span className="font-normal text-ink-2">{note}</span>
      </h4>
      <ul className="mt-1.5 border-t border-rule-soft">
        {problems.map((problem) => (
          <ProblemRow
            key={`${problem.column} ${problem.message}`}
            problem={problem}
            severalFiles={severalFiles}
          />
        ))}
      </ul>
    </div>
  );
}

function ProblemRow({ problem, severalFiles }: { problem: Problem; severalFiles: boolean }) {
  const { severity, column, message, fix, count, places } = problem;
  const Icon = severity === "error" ? CircleAlert : TriangleAlert;
  return (
    <li className="grid grid-cols-[1rem_minmax(0,1fr)] gap-x-2.5 gap-y-1 border-b border-rule-soft py-2.5 md:grid-cols-[1rem_minmax(0,1.15fr)_minmax(0,1fr)] md:gap-x-3">
      <Icon
        size={15}
        aria-hidden="true"
        className={severity === "error" ? "mt-0.5 text-danger" : "mt-0.5 text-caution"}
      />
      <div>
        <p>
          {column ? <span className="font-medium">{column}: </span> : null}
          {message}
        </p>
        {fix ? <p className="text-ink-2">{fix}</p> : null}
      </div>
      {places.length > 0 ? (
        <Places places={places} count={count} severalFiles={severalFiles} />
      ) : null}
    </li>
  );
}

const SHOWN_AT_FIRST = 5;

function Places({
  places,
  count,
  severalFiles,
}: {
  places: ProblemPlace[];
  count: number;
  severalFiles: boolean;
}) {
  const [all, setAll] = useState(false);
  const shown = all ? places : places.slice(0, SHOWN_AT_FIRST);
  const hidden = count - shown.length;
  return (
    <div className="col-start-2 md:col-start-3">
      <ul className="flex flex-wrap gap-x-4 text-ink-2">
        {shown.map(({ file, row, value }) => (
          <li key={`${file} ${row} ${value}`} className="wrap-anywhere">
            {severalFiles ? `${file}, row ` : "Row "}
            <span className="figure text-ink">{format.integer(row)}</span>
            {value === undefined || value === "" ? null : ` “${value}”`}
          </li>
        ))}
      </ul>
      {hidden > 0 ? (
        all ? (
          <p className="text-ink-2">and {format.plural(hidden, "more row")}</p>
        ) : (
          <TextButton onClick={() => setAll(true)}>
            Show {places.length < count ? `the first ${format.integer(places.length)}` : `all ${format.integer(count)}`}
          </TextButton>
        )
      ) : null}
    </div>
  );
}
