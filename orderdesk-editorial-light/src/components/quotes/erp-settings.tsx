"use client";

import clsx from "clsx";
import { Field, Radio, Select, Switch } from "@/components/ui";
import {
  ERP_DATE_FORMATS,
  ERP_DELIMITERS,
  ERP_LAYOUTS,
  erpDate,
  type ErpDateFormat,
  type ErpDelimiter,
  type ErpLayout,
} from "@/lib/export/erp";
import { unitPlain } from "@/lib/format";
import type { Quote } from "@/lib/types";

/** The layouts to choose from: the ones that come with OrderDesk, then their own. */
export function LayoutList({
  chosen,
  saved,
  changed,
  onChoose,
}: {
  chosen: string;
  saved: ErpLayout[];
  /** Layouts with changes nobody has saved yet. */
  changed: (id: string) => boolean;
  onChoose: (id: string) => void;
}) {
  const group = (legend: string, layouts: ErpLayout[]) => (
    <fieldset>
      <legend className="mb-2 text-small font-medium text-ink-2">{legend}</legend>
      <div className="flex flex-col gap-1.5">
        {layouts.map(({ id, label }) => (
          <Radio
            key={id}
            name="erp-layout"
            checked={id === chosen}
            onChange={() => onChoose(id)}
            label={<span className={clsx("wrap-anywhere", id === chosen && "font-medium")}>{label}</span>}
            hint={changed(id) ? "Changed, not saved" : undefined}
          />
        ))}
      </div>
    </fieldset>
  );
  return (
    <div className="flex flex-col gap-5">
      {group("Starting layouts", ERP_LAYOUTS)}
      {saved.length > 0 ? group("Your layouts", saved) : null}
    </div>
  );
}

const DECIMALS = [2, 3, 4] as const;

/** How dates, prices and the file itself are written. */
export function FormatSettings({
  layout,
  quote,
  onChange,
}: {
  layout: ErpLayout;
  /** Examples come from this one. */
  quote: Quote | undefined;
  onChange: (next: Partial<ErpLayout>) => void;
}) {
  const day = quote?.createdAt ?? "2027-01-05";
  const price = quote?.lines[0]?.unitPrice ?? 14.1;
  const freight = quote ? quote.totals.freight : 1;
  return (
    <div className="flex flex-col gap-4">
      <Field label="Dates" hint={`Like ${erpDate(day, layout.dates)}`}>
        {(id, aria) => (
          <Select
            id={id}
            {...aria}
            value={layout.dates}
            onChange={(event) => onChange({ dates: event.target.value as ErpDateFormat })}
          >
            {ERP_DATE_FORMATS.map((format) => (
              <option key={format} value={format}>
                {format}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="Prices" hint={`Like ${unitPlain(price, layout.decimals)}`}>
        {(id, aria) => (
          <Select
            id={id}
            {...aria}
            value={layout.decimals}
            onChange={(event) => onChange({ decimals: Number(event.target.value) as ErpLayout["decimals"] })}
          >
            {DECIMALS.map((places) => (
              <option key={places} value={places}>
                {places} decimals
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="Between columns">
        {(id) => (
          <Select id={id} value={layout.delimiter} onChange={(event) => onChange({ delimiter: event.target.value as ErpDelimiter })}>
            {ERP_DELIMITERS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Switch
        label="Column names in the first row"
        checked={layout.header}
        onChange={(header) => onChange({ header })}
        className="mt-1"
      />
      <Switch
        label="Freight as a row of its own"
        hint={freight === 0 ? `${quote!.id} ships free, so it has no such row.` : undefined}
        checked={layout.freightRow}
        onChange={(freightRow) => onChange({ freightRow })}
      />
    </div>
  );
}
