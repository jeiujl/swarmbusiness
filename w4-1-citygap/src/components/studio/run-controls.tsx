"use client";

import { StorefrontMark } from "@/components/map/storefront-mark";
import {
  countResults,
  useRunPhase,
  useRunStore,
  useSweepProgress,
  type ResultCount,
} from "@/components/map/run-store";
import { Button, ButtonLink, cn } from "@/components/ui";
import type { CityModel } from "@/lib/engine";
import * as format from "@/lib/format";
import { useDataStore } from "@/lib/state";

/** Starts the citywide run and says what it does. */
export function RunButton({ model, onStart }: { model: CityModel; onStart?: () => void }) {
  const start = useRunStore((state) => state.start);
  const phase = useRunPhase();
  const total = model.dataset.vacancies.length;
  const running = phase === "computing" || phase === "sweeping";
  return (
    <>
      <Button
        variant="primary"
        size="lg"
        className="w-full"
        disabled={running || total === 0}
        onClick={() => {
          onStart?.();
          void start();
        }}
      >
        {running ? "Simulating" : "Simulate all storefronts"}
      </Button>
      <p className="mt-2 text-caption text-ink-2">
        {total === 0
          ? "This dataset has no vacant storefronts."
          : `Finds the best business type for each of the ${format.plural(total, "vacant storefront")}.`}
      </p>
      <p role="status" className="sr-only">
        {running ? `Simulating ${format.plural(total, "storefront")}` : ""}
      </p>
    </>
  );
}

/** The legend of the new map: how many storefronts suit each business type. Rows filter the map. */
export function RunResults({ model, className }: { model: CityModel; className?: string }) {
  const simulations = useDataStore((state) => state.batch.simulations);
  const progress = useSweepProgress();
  const filter = useRunStore((state) => state.filter);
  const setFilter = useRunStore((state) => state.setFilter);
  const hide = useRunStore((state) => state.hide);
  const results = countResults(model, simulations, progress).sort(byCount);
  const passed = results.reduce((sum, { count }) => sum + count, 0);
  const total = model.dataset.vacancies.length;
  return (
    <section className={className}>
      <h2 className="text-title">The new map of the city</h2>
      <p className="mt-1 text-caption text-ink-2">
        The best business type for each storefront. Choose one to see only its storefronts.
      </p>
      <ul className="mt-2.5 border-t">
        <ResultRow
          label="All storefronts"
          count={passed}
          pressed={filter === null}
          onClick={() => setFilter(null)}
        />
        {results.map(({ kind, label, count }) => (
          <ResultRow
            key={kind}
            kind={kind}
            label={label}
            count={count}
            pressed={filter === kind}
            disabled={count === 0}
            onClick={() => setFilter(filter === kind ? null : kind)}
          />
        ))}
      </ul>
      <dl className="mt-3 flex gap-5 text-caption text-ink-2">
        <FitKey fit="strong" label="Strong fit" />
        <FitKey fit="workable" label="Workable" />
      </dl>
      <div className={cn("mt-4 flex flex-col gap-2", passed < total && "invisible")}>
        <ButtonLink href="/leaderboard" variant="secondary">
          Open the leaderboard
        </ButtonLink>
        <Button variant="quiet" onClick={hide}>
          Back to the map of demand
        </Button>
      </div>
    </section>
  );
}

/** Most storefronts first. "Nothing works" stays last, because it is not a business type. */
function byCount(a: ResultCount, b: ResultCount): number {
  if (a.kind === "none") return 1;
  if (b.kind === "none") return -1;
  return b.count - a.count;
}

function ResultRow({
  kind,
  label,
  count,
  pressed,
  disabled,
  onClick,
}: {
  kind?: ResultCount["kind"];
  label: string;
  count: number;
  pressed: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <li className="border-b">
      <button
        type="button"
        aria-pressed={pressed}
        disabled={disabled}
        onClick={onClick}
        className="flex min-h-7.5 w-full items-center gap-2 px-1 text-left text-caption transition-colors duration-100 hover:bg-hover disabled:pointer-events-none disabled:opacity-50 aria-pressed:bg-pressed aria-pressed:font-medium pointer-coarse:min-h-11"
      >
        <span className="flex w-4 shrink-0 justify-center">
          {kind ? <ResultMark kind={kind} /> : null}
        </span>
        <span className="min-w-0 flex-1">{label}</span>
        <span className="figure">{format.integer(count)}</span>
      </button>
    </li>
  );
}

function ResultMark({ kind }: { kind: ResultCount["kind"] }) {
  return (
    <svg viewBox="-7 -7 14 14" width={14} height={14} aria-hidden="true">
      <StorefrontMark result={kind === "none" ? "none" : { use: kind, fit: "strong" }} />
    </svg>
  );
}

function FitKey({ fit, label }: { fit: "strong" | "workable"; label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <dt
        aria-hidden="true"
        className={cn("size-3 rounded-full", fit === "strong" ? "bg-signal" : "bg-signal-soft")}
      />
      <dd>{label}</dd>
    </div>
  );
}
