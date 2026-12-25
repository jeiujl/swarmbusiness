import type { Vacancy } from "@/lib/types";

/** What the unit and its zoning allow, in the words of the data. */
export function UnitNotes({ vacancy: { zoning, features } }: { vacancy: Vacancy }) {
  return (
    <div className="mt-3.5 flex flex-col gap-1.5 text-caption text-ink-2">
      {features && features.length > 0 ? <p>{features.join(". ")}.</p> : null}
      <p>
        Zoned {zoning.code}. {zoning.note}
      </p>
    </div>
  );
}
