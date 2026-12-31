"use client";

import clsx from "clsx";
import { ChevronDown, ChevronUp, GripVertical, Plus, X } from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";
import { announce, IconButton, Popover, SearchList, Select, TextInput, toast } from "@/components/ui";
import { erpCells, type ErpColumn, type ErpLayout } from "@/lib/export/erp";
import { moved } from "@/lib/export/erp-edit";
import { ERP_FIELD_IDS, ERP_FIELDS, type ErpFieldId, type ErpRow } from "@/lib/export/erp-fields";

type Filling = ErpFieldId | "fixed";
const GROUPS = ["Order", "Account", "Line"] as const;
const FILLINGS: Filling[] = [...ERP_FIELD_IDS, "fixed"];
const nameOf = (field: Filling) => (field === "fixed" ? "The same text in every row" : ERP_FIELDS[field].label);

/** What the file has in it: every column with its name and what fills it. Rename, reorder, add, remove. */
export function ErpColumns({
  layout,
  example,
  active,
  onActive,
  onChange,
}: {
  layout: ErpLayout;
  /** The first row of the preview, to show what each column would say. */
  example: ErpRow | null;
  active: number | null;
  onActive: (column: number | null) => void;
  onChange: (columns: ErpColumn[]) => void;
}) {
  const { columns } = layout;
  const list = useRef<HTMLOListElement>(null);
  const [dragged, setDragged] = useState<number | null>(null);
  const [target, setTarget] = useState<number | null>(null);
  const [cells = []] = example ? erpCells([example], layout) : [];

  /** After the list has changed, puts the keyboard back on one control of a column. */
  const focus = (column: number, control: string) =>
    requestAnimationFrame(() => {
      const row = list.current?.children[column];
      const wanted = row?.querySelector<HTMLElement>(`[data-control="${control}"]:not(:disabled)`);
      (wanted ?? row?.querySelector<HTMLElement>("[data-control=name]"))?.focus();
    });

  function move(from: number, to: number, control = "name") {
    if (to < 0 || to >= columns.length || to === from) return;
    onChange(moved(columns, from, to));
    onActive(to);
    announce(`${columns[from].header || "Column"} is now column ${to + 1}`);
    focus(to, control);
  }

  function add(field: Filling) {
    onChange([...columns, field === "fixed" ? { header: "", field, fixed: "" } : { header: ERP_FIELDS[field].label, field }]);
    onActive(columns.length);
    focus(columns.length, "name");
  }

  function remove(at: number) {
    const before = columns;
    onChange(columns.filter((_, i) => i !== at));
    onActive(null);
    focus(Math.min(at, columns.length - 2), "remove");
    toast({
      title: columns[at].header.trim() ? `${columns[at].header} removed` : "Column removed",
      tone: "neutral",
      action: { label: "Undo", run: () => onChange(before) },
    });
  }

  const change = (at: number, next: Partial<ErpColumn>) =>
    onChange(columns.map((column, i) => (i === at ? { ...column, ...next } : column)));

  const refill = (at: number, field: Filling) => {
    const { header, field: old } = columns[at];
    // A name nobody touched follows what fills the column.
    const untouched = header.trim() === "" || (old !== "fixed" && header === ERP_FIELDS[old].label);
    const renamed = untouched && field !== "fixed" ? { header: ERP_FIELDS[field].label } : {};
    change(at, { field, fixed: field === "fixed" ? "" : undefined, ...renamed });
  };

  return (
    <section aria-labelledby="erp-columns" className="@container min-w-0">
      <div className="flex items-center justify-between gap-4">
        <h2 id="erp-columns" className="text-lead font-semibold">
          Columns <span className="font-normal text-ink-3">{columns.length}</span>
        </h2>
        <AddColumn used={columns} onAdd={add} />
      </div>
      <div
        aria-hidden="true"
        className={clsx(GRID, "mt-3 h-8 border-b border-line text-micro font-medium text-ink-3 @max-[44rem]:hidden")}
      >
        <span />
        <span>Name in the file</span>
        <span>Filled with</span>
        <span>In the first row</span>
      </div>
      <ol
        ref={list}
        onDragOver={(event) => dragged !== null && event.preventDefault()}
        // The keyboard never lands under the preview above or the bar that offers to save.
        className="@max-[44rem]:mt-3 @max-[44rem]:border-t @max-[44rem]:border-line [&_[data-control]]:scroll-mt-(--preview,0px) [&_[data-control]]:scroll-mb-28 max-sm:[&_[data-control]]:scroll-mb-36"
      >
        {columns.map((column, i) => (
          <ColumnRow
            key={i}
            column={column}
            at={i}
            count={columns.length}
            example={cells[i]}
            active={active === i}
            drop={dragged !== null && target === i && dragged !== i ? (dragged < i ? "below" : "above") : null}
            dragged={dragged === i}
            onActive={() => onActive(i)}
            onChange={(next) => change(i, next)}
            onRefill={(field) => refill(i, field)}
            onMove={(by, control) => move(i, i + by, control)}
            onRemove={() => remove(i)}
            onDrag={(event) => {
              if (event === "start") setDragged(i);
              else if (event === "over") setTarget(i);
              else {
                if (dragged !== null && target !== null) move(dragged, target);
                setDragged(null);
                setTarget(null);
              }
            }}
          />
        ))}
      </ol>
      {columns.length > 8 ? (
        <div className="mt-3 [&_button]:scroll-mb-28 max-sm:[&_button]:scroll-mb-36">
          <AddColumn used={columns} onAdd={add} align="start" />
        </div>
      ) : null}
    </section>
  );
}

/** The last column holds three buttons, which are larger under a finger. */
const GRID = clsx(
  "grid items-center gap-x-3 [--buttons:6rem] touch:[--buttons:7.5rem]",
  "grid-cols-[2.75rem_minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1fr)_var(--buttons)]",
);

function ColumnRow({
  column,
  at,
  count,
  example,
  active,
  drop,
  dragged,
  onActive,
  onChange,
  onRefill,
  onMove,
  onRemove,
  onDrag,
}: {
  column: ErpColumn;
  at: number;
  count: number;
  example: string | undefined;
  active: boolean;
  /** Where a column that is being dragged would land. */
  drop: "above" | "below" | null;
  dragged: boolean;
  onActive: () => void;
  onChange: (next: Partial<ErpColumn>) => void;
  onRefill: (field: Filling) => void;
  onMove: (by: 1 | -1, control: string) => void;
  onRemove: () => void;
  onDrag: (event: "start" | "over" | "end") => void;
}) {
  const position = at + 1;

  const byKeyboard = (event: KeyboardEvent) => {
    const by = { ArrowUp: -1, ArrowDown: 1 }[event.key] as 1 | -1 | undefined;
    const { tagName, dataset } = event.target as HTMLElement;
    // On a select, Alt and an arrow open its list.
    if (!by || !event.altKey || tagName === "SELECT") return;
    event.preventDefault();
    onMove(by, dataset.control ?? "name");
  };

  return (
    <li
      onFocus={onActive}
      onKeyDown={byKeyboard}
      onDragEnter={() => onDrag("over")}
      className={clsx(
        GRID,
        "relative border-b border-line py-1.5",
        "@max-[44rem]:grid-cols-[2.25rem_minmax(0,1fr)_auto] @max-[44rem]:gap-y-1.5 @max-[44rem]:py-3",
        active && "bg-carbon-wash",
        dragged && "opacity-45",
        drop && "before:absolute before:inset-x-0 before:h-0.5 before:bg-carbon",
        drop === "above" && "before:-top-px",
        drop === "below" && "before:-bottom-px",
      )}
    >
      <span
        draggable
        onDragStart={(event) => {
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setData("text/plain", column.header);
          onDrag("start");
        }}
        onDragEnd={() => onDrag("end")}
        className="flex h-9 cursor-grab items-center justify-end gap-1 pr-1 text-small text-ink-3 active:cursor-grabbing"
      >
        <GripVertical aria-hidden="true" className="size-3.5 touch:hidden" />
        {position}
      </span>
      <TextInput
        aria-label={`Name of column ${position}`}
        data-control="name"
        value={column.header}
        onChange={(event) => onChange({ header: event.target.value })}
        className="@max-[44rem]:col-start-2"
      />
      <span className="flex min-w-0 gap-2 @max-[44rem]:col-start-2 @max-[44rem]:row-start-2">
        <Select
          aria-label={`What fills column ${position}`}
          data-control="field"
          value={column.field}
          onChange={(event) => onRefill(event.target.value as Filling)}
          className="min-w-0 flex-1"
        >
          {GROUPS.map((group) => (
            <optgroup key={group} label={group}>
              {ERP_FIELD_IDS.filter((id) => ERP_FIELDS[id].group === group).map((id) => (
                <option key={id} value={id}>
                  {ERP_FIELDS[id].label}
                </option>
              ))}
            </optgroup>
          ))}
          <option value="fixed">Fixed text</option>
        </Select>
        {column.field === "fixed" ? (
          <span className="w-2/5 shrink-0">
            <TextInput
              aria-label={`Text in column ${position}`}
              data-control="fixed"
              placeholder="Text"
              value={column.fixed ?? ""}
              onChange={(event) => onChange({ fixed: event.target.value })}
            />
          </span>
        ) : null}
      </span>
      <span
        title={example}
        className="truncate text-small text-ink-2 @max-[44rem]:col-start-2 @max-[44rem]:row-start-3"
      >
        {example || <span className="text-ink-3">Empty</span>}
      </span>
      <span className="flex items-center justify-end @max-[44rem]:col-start-3 @max-[44rem]:row-span-3 @max-[44rem]:row-start-1 @max-[44rem]:flex-col">
        <IconButton
          label="Move up"
          keys="alt+arrowup"
          data-control="up"
          disabled={at === 0}
          icon={<ChevronUp className="size-4" />}
          onClick={() => onMove(-1, "up")}
        />
        <IconButton
          label="Move down"
          keys="alt+arrowdown"
          data-control="down"
          disabled={position === count}
          icon={<ChevronDown className="size-4" />}
          onClick={() => onMove(1, "down")}
        />
        <IconButton label="Remove" data-control="remove" icon={<X className="size-4" />} onClick={onRemove} />
      </span>
    </li>
  );
}

/** Everything a column can be filled with, with search. Ones already in the file say so. */
function AddColumn({
  used,
  align = "end",
  onAdd,
}: {
  used: ErpColumn[];
  align?: "start" | "end";
  onAdd: (field: Filling) => void;
}) {
  return (
    <Popover
      label="Add a column"
      align={align}
      size="sm"
      trigger={
        <>
          <Plus aria-hidden="true" className="size-3.5" />
          Add a column
        </>
      }
    >
      {(close) => (
        <FieldSearch
          used={used}
          onPick={(field) => {
            close();
            onAdd(field);
          }}
        />
      )}
    </Popover>
  );
}

function FieldSearch({ used, onPick }: { used: ErpColumn[]; onPick: (field: Filling) => void }) {
  const [query, setQuery] = useState("");
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const found = FILLINGS.filter((field) => words.every((word) => nameOf(field).toLowerCase().includes(word)));
  return (
    <SearchList
      label="What to add"
      placeholder="Search what to add"
      query={query}
      onQuery={setQuery}
      items={found}
      itemKey={(field) => field}
      onPick={onPick}
      empty="Nothing by that name. Fixed text can stand in for it."
    >
      {(field) => (
        <span className="flex items-baseline justify-between gap-3">
          {nameOf(field)}
          <span className="shrink-0 text-small text-ink-3">
            {used.some((column) => column.field === field && field !== "fixed") ? "In the file" : null}
          </span>
        </span>
      )}
    </SearchList>
  );
}
