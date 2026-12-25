"use client";

import clsx from "clsx";
import { ChevronDown } from "lucide-react";
import { useId, type ReactNode } from "react";
import { Checkbox, Popover, Radio } from "@/components/ui";
import { count as format } from "@/lib/format";

export interface FilterOption {
  value: string;
  label: string;
  /** Rows it would show with everything else as it is. Leave out while that is not known. */
  count?: number;
}

/** A filter with something set reads as chosen: its name, then the choice. */
function Trigger({ label, chosen }: { label: string; chosen: string | null }) {
  return (
    <>
      {label}
      {chosen ? <span className="max-w-40 truncate font-medium text-ink">{chosen}</span> : null}
      <ChevronDown aria-hidden="true" className="size-3.5" />
    </>
  );
}

const triggerClass = (set: boolean) =>
  clsx(
    "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-control border px-2.5 text-small whitespace-nowrap transition-colors touch:h-10",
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
}: {
  label: string;
  options: FilterOption[];
  value: string;
  onChange: (value: string) => void;
}) {
  const name = useId();
  const chosen = options.find((option) => option.value === value);
  const set = value !== options[0].value;
  return (
    <Popover
      label={label}
      bare
      className={triggerClass(set)}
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

/** The same for a filter where several choices can be on at once. Nothing chosen means all of them. */
export function MultiFilterButton({
  label,
  options,
  values,
  onChange,
  header,
  className,
}: {
  label: string;
  options: FilterOption[];
  values: string[];
  onChange: (values: string[]) => void;
  /** Above the choices, for a long list: a field that narrows it. */
  header?: ReactNode;
  className?: string;
}) {
  const names = options.filter((option) => values.includes(option.value)).map((option) => option.label);
  const chosen = names.length > 1 ? `${names[0]} and ${names.length - 1} more` : (names[0] ?? null);
  return (
    <Popover
      label={label}
      bare
      className={triggerClass(values.length > 0)}
      panelClassName={clsx("w-72! p-1.5", className)}
      trigger={<Trigger label={label} chosen={chosen} />}
    >
      {() => (
        <fieldset className="flex flex-col">
          <legend className="sr-only">{label}</legend>
          {header}
          {options.map((option, i) => (
            <Checkbox
              key={option.value}
              checked={values.includes(option.value)}
              onChange={(event) =>
                onChange(
                  event.target.checked
                    ? [...values, option.value]
                    : values.filter((value) => value !== option.value),
                )
              }
              className={OPTION}
              data-autofocus={i === 0 && !header ? "" : undefined}
              label={<OptionLabel label={option.label} count={option.count} />}
            />
          ))}
          {values.length > 0 ? (
            <button
              type="button"
              onClick={() => onChange([])}
              className="mt-1 h-8 rounded-control border-t border-transparent px-2.5 text-left text-small text-carbon hover:underline touch:h-10"
            >
              Show all
            </button>
          ) : null}
        </fieldset>
      )}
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
