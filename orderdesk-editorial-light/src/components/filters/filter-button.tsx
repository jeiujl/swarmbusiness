"use client";

import clsx from "clsx";
import { ChevronDown } from "lucide-react";
import { Fragment, useId, useState, type ReactNode } from "react";
import { Checkbox, Popover, Radio, SearchInput } from "@/components/ui";
import { count as format } from "@/lib/format";

export interface FilterOption {
  value: string;
  label: string;
  /** Rows it would show with everything else as it is. Leave out while that is not known. */
  count?: number;
  /** Options of one group stand under its name. Only where several can be chosen. */
  group?: string;
}

/** A filter with something set reads as chosen: its name, then the choice. */
export function Trigger({ label, chosen }: { label: string; chosen: string | null }) {
  return (
    <>
      {label}
      {chosen ? <span className="max-w-40 truncate font-medium text-ink">{chosen}</span> : null}
      <ChevronDown aria-hidden="true" className="size-3.5" />
    </>
  );
}

export const triggerClass = (set: boolean) =>
  clsx(
    "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-control border px-2.5 text-small whitespace-nowrap transition-colors touch:h-10 print:hidden",
    set ? "border-ink-3 bg-paper text-ink-2" : "border-line-2 bg-paper text-ink-2 hover:border-edge hover:text-ink",
  );

function OptionLabel({ label, count }: { label: ReactNode; count?: number }) {
  return (
    <span className="flex justify-between gap-6">
      <span className="min-w-0">{label}</span>
      {count === undefined ? null : (
        <span className="text-ink-3">
          {format(count)}
          <span className="sr-only"> shown</span>
        </span>
      )}
    </span>
  );
}

const OPTION = "w-full rounded-control px-2.5 py-1.5 hover:bg-well [&>span:last-child]:flex-1";

/**
 * One filter as a button. It opens a short list where every choice says how many
 * rows it leaves, and applies as soon as it is picked. The first option is the
 * one that does not narrow anything.
 */
export function FilterButton({
  label,
  options,
  value,
  onChange,
  setting = false,
}: {
  label: string;
  options: FilterOption[];
  value: string;
  onChange: (value: string) => void;
  /** It decides how the rows are shown, not which ones: every option counts as a choice, the first one too. */
  setting?: boolean;
}) {
  const name = useId();
  const chosen = options.find((option) => option.value === value);
  const set = setting || value !== options[0].value;
  return (
    <Popover
      label={label}
      bare
      className={triggerClass(set && !setting)}
      panelClassName="w-64! p-1.5"
      trigger={<Trigger label={label} chosen={set ? (chosen?.label ?? value) : null} />}
    >
      {() => (
        <fieldset className="flex flex-col">
          <legend className="sr-only">{label}</legend>
          {options.map((option) => (
            <Radio
              key={option.value}
              name={name}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className={OPTION}
              data-autofocus={option.value === value ? "" : undefined}
              label={<OptionLabel label={option.label} count={option.count} />}
            />
          ))}
        </fieldset>
      )}
    </Popover>
  );
}

/** The choices of a filter with several. A long list has a field that narrows it. */
function Choices({
  label,
  options,
  values,
  onChange,
  search,
}: {
  label: string;
  options: FilterOption[];
  values: string[];
  onChange: (values: string[]) => void;
  search?: string;
}) {
  const [typed, setTyped] = useState("");
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = options.filter((option) => words.every((word) => option.label.toLowerCase().includes(word)));
  return (
    <fieldset className="flex flex-col">
      <legend className="sr-only">{label}</legend>
      {search ? (
        <SearchInput
          label={search}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          data-autofocus
          className="sticky top-0 z-1 -mx-1.5 -mt-1.5 mb-1.5 border-b border-line bg-paper p-1.5"
        />
      ) : null}
      {shown.map((option, i) => (
        <Fragment key={option.value}>
          {option.group && option.group !== shown[i - 1]?.group ? (
            <p className={clsx("px-2.5 pb-1 text-small text-ink-3", i === 0 ? "pt-1.5" : "pt-3")}>{option.group}</p>
          ) : null}
          <Checkbox
            checked={values.includes(option.value)}
            onChange={(event) =>
              onChange(
                event.target.checked ? [...values, option.value] : values.filter((value) => value !== option.value),
              )
            }
            className={OPTION}
            data-autofocus={i === 0 && !search ? "" : undefined}
            label={<OptionLabel label={option.label} count={option.count} />}
          />
        </Fragment>
      ))}
      {shown.length === 0 ? <p className="px-2.5 py-1.5 text-ink-3">None by that name</p> : null}
      {values.length > 0 ? (
        <button
          type="button"
          onClick={() => onChange([])}
          className="mt-1 h-8 rounded-control px-2.5 text-left text-small text-carbon hover:underline touch:h-10"
        >
          Show all
        </button>
      ) : null}
    </fieldset>
  );
}

/** The same for a filter where several choices can be on at once. Nothing chosen means all of them. */
export function MultiFilterButton({
  search,
  className,
  ...choices
}: {
  label: string;
  options: FilterOption[];
  values: string[];
  onChange: (values: string[]) => void;
  /** For a long list: what the field that narrows it is called. */
  search?: string;
  className?: string;
}) {
  const { label, options, values } = choices;
  const names = options.filter((option) => values.includes(option.value)).map((option) => option.label);
  const chosen = names.length > 1 ? `${names[0]} and ${names.length - 1} more` : (names[0] ?? null);
  return (
    <Popover
      label={label}
      bare
      className={triggerClass(values.length > 0)}
      panelClassName={clsx("w-72! max-h-[min(26rem,calc(100dvh-1rem))]! p-1.5", className)}
      trigger={<Trigger label={label} chosen={chosen} />}
    >
      {() => <Choices {...choices} search={search} />}
    </Popover>
  );
}

/** A filter that is on or off. */
export function FilterToggle({
  label,
  count,
  on,
  onChange,
}: {
  label: string;
  count?: number;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <button type="button" aria-pressed={on} onClick={() => onChange(!on)} className={triggerClass(on)}>
      <span className={clsx(on && "font-medium text-ink")}>{label}</span>
      {count === undefined ? null : (
        <span className="text-ink-3">
          {format(count)}
          <span className="sr-only"> shown</span>
        </span>
      )}
    </button>
  );
}
