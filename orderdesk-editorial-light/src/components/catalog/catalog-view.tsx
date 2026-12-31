"use client";

import { FileDown } from "lucide-react";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Button, Dialog, EmptyState, LinkButton, Page, Skeleton, toast } from "@/components/ui";
import { DEMO_BOOK } from "@/lib/book";
import {
  CATALOG_DEFAULTS,
  catalogColumns,
  catalogRows,
  lensOf,
  narrow,
  NOT_NARROWED,
  searchRows,
  sortRows,
  type CatalogFilters,
  type CatalogRow,
  type Lens,
} from "@/lib/catalog";
import { useCommands, type Command } from "@/lib/commands";
import { toCsv, UTF8_BOM } from "@/lib/csv";
import { download } from "@/lib/download";
import { isoDay, plural, receivedLabel } from "@/lib/format";
import { useFilters, useNow } from "@/lib/hooks";
import { useListKeys } from "@/lib/list";
import { backToDemoCatalog, costsDiffer, usePriceList } from "@/lib/price-list";
import { useBook, useMe, useRules } from "@/lib/store";
import { ItemDrawer } from "./item-drawer";
import { ItemTable } from "./item-table";
import { LONG_HEAD_HEIGHT } from "./long-table";
import { Toolbar } from "./toolbar";
import { useVisibleRows } from "./use-visible-rows";

function downloadView(rows: CatalogRow[], lens: Lens) {
  const name = `catalog-${lens.tier}-${isoDay(new Date())}.csv`;
  download(name, UTF8_BOM + toCsv(rows, catalogColumns(lens)), "text/csv");
  toast({ title: `${plural(rows.length, "item")} downloaded`, body: `${name} has our cost in it.` });
}

/** Where the prices come from, once they are not the ones the demo came with. */
function PriceSource({ onGoBack }: { onGoBack: () => void }) {
  const now = useNow();
  const list = usePriceList();
  const manager = useMe().role === "manager";
  if (!list || !now) return null;
  const from = `Prices from ${list.name}, ${receivedLabel(list.at, now)}.`;
  if (!manager && costsDiffer(list.book, DEMO_BOOK)) return ` ${from} A manager can go back to the demo catalog.`;
  return (
    <>
      {" "}
      {from}{" "}
      <button type="button" className="rounded-tag text-carbon hover:underline" onClick={onGoBack}>
        Go back to the demo catalog
      </button>
    </>
  );
}

/** One press would take every import along, so it asks, and what it did can be undone. */
function GoBack({ open, onClose }: { open: boolean; onClose: () => void }) {
  const list = usePriceList();
  const goBack = () => {
    onClose();
    const undo = backToDemoCatalog();
    toast({
      title: "Back to the demo catalog",
      body: "Open orders are priced from it again.",
      action: { label: "Undo", run: undo },
    });
  };
  return (
    <Dialog
      open={open && list !== null}
      onClose={onClose}
      title="Go back to the demo catalog?"
      footer={
        <>
          <Button onClick={onClose}>Keep these prices</Button>
          <Button variant="primary" data-autofocus onClick={goBack}>
            Go back
          </Button>
        </>
      }
    >
      <p className="text-pretty text-ink-2">
        What was imported goes, and open orders are priced from the demo catalog again. Quotes on file keep the costs they were filed
        with.
      </p>
    </Dialog>
  );
}

function NothingFound({ filters, hidden, change }: { filters: CatalogFilters; hidden: number; change: (next: Partial<CatalogFilters>) => void }) {
  const query = filters.q.trim();
  if (hidden > 0) {
    return (
      <EmptyState
        title="No item passes these filters"
        className="px-0!"
        action={<Button onClick={() => change(NOT_NARROWED)}>Clear the filters</Button>}
      >
        {query ? `Without them, ${plural(hidden, "item")} ${hidden === 1 ? "matches" : "match"} “${query}”.` : null}
      </EmptyState>
    );
  }
  return (
    <EmptyState
      title={`We do not carry “${query}”`}
      className="px-0!"
      action={<Button onClick={() => change({ q: "" })}>Show the whole catalog</Button>}
    >
      Try part of the number, or the size and the kind of thing, such as 20 amp breaker.
    </EmptyState>
  );
}

const ABOUT = "What we sell, what it costs us and what each kind of account pays.";

const Actions = ({ onDownload }: { onDownload?: () => void }) => (
  <>
    <Button icon={<FileDown className="size-4" />} disabled={!onDownload} onClick={onDownload}>
      Download CSV
    </Button>
    <LinkButton href="/catalog/import" variant="primary">
      Import a price file
    </LinkButton>
  </>
);

/** What the server sends: the page at the size it will have. */
export const CatalogLoading = () => (
  <Page title="Catalog" description={ABOUT} actions={<Actions />}>
    <div aria-hidden="true" className="@container">
      <Skeleton className="h-10 w-full max-w-xl" />
      <Skeleton className="mt-3 h-8 w-[56rem] max-w-full touch:h-10" />
      <div className="mt-3 border-b border-line @min-[60rem]:pt-9">
        {Array.from({ length: 12 }, (_, i) => (
          <div key={i} className="flex h-13 items-center gap-8 border-t border-line px-3 @max-[60rem]:h-21">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-20 max-md:hidden" />
            <Skeleton className="h-4 w-20" />
          </div>
        ))}
      </div>
    </div>
  </Page>
);

/** Every item we sell, with its price for a kind of account and its stock seen from a branch. */
export function CatalogView() {
  const [filters, change] = useFilters(CATALOG_DEFAULTS);
  const [goingBack, setGoingBack] = useState(false);
  const me = useMe();
  const book = useBook();
  const rules = useRules();
  const lens = useMemo(() => lensOf(filters, me.branch, rules), [filters, me.branch, rules]);

  const all = useMemo(() => catalogRows(book, lens), [book, lens]);
  const query = useDeferredValue(filters.q);
  const found = useMemo(() => searchRows(book, all, query), [book, all, query]);
  const rows = useMemo(() => sortRows(narrow(found, filters), filters.sort), [found, filters]);

  const visible = useVisibleRows(rows.length, LONG_HEAD_HEIGHT);
  const ids = useMemo(() => rows.map(({ sku }) => sku.id), [rows]);
  const open = useCallback((item: string) => change({ item }), [change]);
  const list = useListKeys({ ids, noun: "items", open, selectable: false, reveal: visible.reveal });

  const { item } = filters;
  const close = useCallback(() => change({ item: "" }), [change]);

  // Back in the list the keyboard is on the item the drawer showed last, which may be far from the one that opened it.
  const lastOpen = useRef("");
  const { goTo } = list;
  useEffect(() => {
    if (item === "" && lastOpen.current !== "") goTo(lastOpen.current);
    lastOpen.current = item;
  }, [item, goTo]);

  useCommands(
    useMemo((): Command[] => {
      const at = ids.indexOf(item);
      const step = (id: string, label: string, keys: string, by: number): Command => ({
        id: `catalog.${id}`,
        label,
        group: "Catalog",
        keys,
        whileDialog: true,
        unlisted: true,
        run: () => ids[at + by] && open(ids[at + by]),
      });
      const file: Command = {
        id: "catalog.download",
        label: `Download ${plural(rows.length, "item")} as CSV`,
        group: "Catalog",
        icon: FileDown,
        keywords: ["export", "save", "excel", "spreadsheet"],
        disabled: rows.length === 0 ? "No items are shown" : undefined,
        run: () => downloadView(rows, lens),
      };
      return at < 0 ? [file] : [file, step("next", "Next item", "j", 1), step("previous", "Previous item", "k", -1)];
    }, [ids, item, open, rows, lens]),
  );

  return (
    <Page
      title="Catalog"
      description={
        <>
          {ABOUT}
          <PriceSource onGoBack={() => setGoingBack(true)} />
        </>
      }
      actions={<Actions onDownload={rows.length > 0 ? () => downloadView(rows, lens) : undefined} />}
    >
      <div className="@container">
        <Toolbar rows={found} shown={rows.length} all={all.length} filters={filters} lens={lens} change={change} />
        <div className="mt-3">
          {rows.length > 0 ? (
            <ItemTable
              rows={rows}
              lens={lens}
              sort={filters.sort}
              list={list}
              visible={visible}
              onSort={(sort) => change({ sort })}
              onOpen={open}
            />
          ) : (
            <NothingFound filters={filters} hidden={found.length} change={change} />
          )}
        </div>
      </div>
      {item ? <ItemDrawer skuId={item} lens={lens} onOpen={open} onClose={close} /> : null}
      <GoBack open={goingBack} onClose={() => setGoingBack(false)} />
    </Page>
  );
}
