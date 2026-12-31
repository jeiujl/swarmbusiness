"use client";

import clsx from "clsx";
import { Copy } from "lucide-react";
import { useId, useMemo, useState, type ReactNode } from "react";
import { differences } from "@/components/order/attributes";
import { OrderLink } from "@/components/shell/order-link";
import { Button, Drawer, Fact, Facts, NumberInput, Quoted, toast } from "@/components/ui";
import { CATEGORY_BY_ID, TIER_LABEL, TIERS } from "@/data/categories";
import { BRANCHES } from "@/data/company";
import { askedFor, branchName, standsInFor, type AskedFor, type Lens } from "@/lib/catalog";
import { copyText } from "@/lib/download";
import { count, percent, plural, quantity, receivedLabel, unitMoney } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { standingLabel, useInbox } from "@/lib/inbox";
import { accountName } from "@/lib/inbox-filters";
import { GRADE_LABEL } from "@/lib/labels";
import { checkPrice, marginPct, quantityBreakPoints } from "@/lib/pricing";
import { networkStock } from "@/lib/stock";
import { useBook } from "@/lib/store";
import type { Sku } from "@/lib/types";
import { forBrowser, itemHref } from "./item-table";

const COMPLIANCE_NOTE = {
  "epa-608": "Refrigerant. Check the buyer's EPA 608 certification before it ships. Ground only.",
  "hazmat-ground": "Ships by ground only.",
};

/** What the attributes say, in the words of the counter: "20 A", "1-pole". */
const attributesOf = (sku: Sku) => differences([sku, { ...sku, attrs: {} }])[0];

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-8 first:mt-6">
      <div className="mb-2.5 flex items-center justify-between gap-4">
        <h3 className="font-semibold">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** Taller for a finger, without taking more room. */
const TALL = "touch:-my-2.5 touch:inline-block touch:py-2.5";

/** Another item, one click away. */
function ItemLink({ sku, onOpen, children }: { sku: Sku; onOpen: (skuId: string) => void; children?: ReactNode }) {
  return (
    <a
      href={itemHref(sku.id)}
      onClick={(event) => {
        if (forBrowser(event)) return;
        event.preventDefault();
        onOpen(sku.id);
      }}
      className={clsx("rounded-tag hover:text-carbon hover:underline", TALL)}
    >
      <span className="font-medium">{sku.mpn}</span> {children ?? <span className="text-ink-2">{sku.brand}</span>}
    </a>
  );
}

function Prices({ sku, lens }: { sku: Sku; lens: Lens }) {
  const [typed, setQty] = useState<number | null>(1);
  const qty = Math.max(1, typed ?? 1);
  const field = useId();
  const off = quantityBreakPoints(sku.cost * qty);
  return (
    <Section
      title="Price"
      aside={
        <span className="flex items-center gap-2 text-small text-ink-2">
          <label htmlFor={field}>For</label>
          <NumberInput id={field} value={typed} onChange={setQty} min={1} max={99_999} step={1} decimals={0} className="w-24! text-right" />
          {sku.uom}
        </span>
      }
    >
      <table className="w-full border-y border-line text-right">
        <thead className="text-small text-ink-3">
          <tr className="[&>th]:py-2 [&>th]:font-normal">
            <th scope="col" className="text-left">Account</th>
            <th scope="col">Price</th>
            <th scope="col">Margin</th>
            <th scope="col">Floor</th>
          </tr>
        </thead>
        <tbody>
          {TIERS.map((tier) => {
            const { tierPrice, floorPrice } = checkPrice({ sku, qty, tier, rules: lens.rules });
            return (
              <tr key={tier} className={clsx("[&>*]:border-t [&>*]:border-line [&>*]:py-2", tier === lens.tier && "font-medium")}>
                <th scope="row" className={clsx("text-left", tier === lens.tier ? "font-medium" : "font-normal")}>
                  {TIER_LABEL[tier]}
                </th>
                <td>{unitMoney(tierPrice)}</td>
                <td>{percent(marginPct(tierPrice, sku.cost))}</td>
                <td className="font-normal text-ink-2">{unitMoney(floorPrice)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-2 text-small text-ink-2">
        We pay {unitMoney(sku.cost)}. The maker lists it at {unitMoney(sku.list)}.
        {off > 0 ? ` An order this size takes up to ${plural(off * 100, "point")} off the margin.` : null}
      </p>
    </Section>
  );
}

function StandIns({ sku, lens, onOpen }: { sku: Sku; lens: Lens; onOpen: (skuId: string) => void }) {
  const book = useBook();
  const links = sku.subs.flatMap((link) => {
    const item = book.sku(link.skuId);
    return item ? [{ ...link, item }] : [];
  });
  if (links.length === 0) return null;
  return (
    <Section title="Can go out instead">
      <ul className="divide-y divide-line border-y border-line">
        {links.map(({ item, grade, note }) => (
          <li key={item.id} className="py-3">
            <p className="flex items-baseline justify-between gap-4">
              <ItemLink sku={item} onOpen={onOpen} />
              <span className="shrink-0">{unitMoney(checkPrice({ sku: item, qty: 1, ...lens }).tierPrice)}</span>
            </p>
            <p className="mt-0.5 text-small text-pretty text-ink-2">
              <span className="font-medium text-ink">{GRADE_LABEL[grade]}.</span> {note}
            </p>
            <p className="mt-0.5 text-small text-ink-3">
              {networkStock(item) > 0
                ? `${count(item.stock[lens.branch])} in ${branchName(lens.branch)}, ${count(networkStock(item))} in all`
                : `Out, ${plural(item.leadDays, "day")} from the maker`}
            </p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** How many of a long list to show before asking. */
const FEW = 5;

function Asked({ sku, onOpen }: { sku: Sku; onOpen: (skuId: string) => void }) {
  const now = useNow();
  const rows = useInbox(true);
  const [all, setAll] = useState(false);
  const asked = useMemo(() => askedFor(rows.map(({ open }) => open), sku.id), [rows, sku.id]);
  const reading = rows.some(({ open }) => open === null);
  const line = ({ open, qty, swap }: AskedFor, i: number) => (
    <li key={`${open.doc.id}:${i}`} className="flex items-baseline justify-between gap-4 py-2.5">
      <span className="min-w-0">
        <OrderLink
          doc={open.doc}
          className={clsx("rounded-tag text-left font-medium hover:text-carbon hover:underline", TALL)}
        >
          {accountName({ doc: open.doc, open })}
        </OrderLink>
        <span className="block text-small text-ink-2">
          {quantity(qty)} {sku.uom}
          {swap ? (
            <>
              , {swap.gone === "out" ? "went out as" : "in place of"} <ItemLink sku={swap.sku} onOpen={onOpen}>{""}</ItemLink>
            </>
          ) : null}
        </span>
      </span>
      <span className="shrink-0 text-right text-small text-ink-2">
        {now ? receivedLabel(open.doc.receivedAt, now) : null}
        <span className="block text-ink-3">
          {standingLabel({ open, standing: rows.find(({ id }) => id === open.doc.id)!.standing })}
        </span>
      </span>
    </li>
  );
  return (
    <Section title="Asked for">
      {asked.length > 0 ? (
        <>
          <ul className="divide-y divide-line border-y border-line">{(all ? asked : asked.slice(0, FEW)).map(line)}</ul>
          {asked.length > FEW ? (
            <Button variant="quiet" size="sm" className="mt-1 -ml-2.5" onClick={() => setAll(!all)}>
              {all ? "Show fewer" : `Show all ${asked.length}`}
            </Button>
          ) : null}
        </>
      ) : (
        <p className="text-ink-2">{reading ? "Reading the requests." : "No request on the desk asks for it."}</p>
      )}
    </Section>
  );
}

function Buyers({ sku }: { sku: Sku }) {
  const book = useBook();
  const buyers = book.customers
    .flatMap((customer) => {
      const paid = customer.lastPaid[sku.id];
      return paid ? [{ customer, ...paid }] : [];
    })
    .sort((a, b) => a.daysAgo - b.daysAgo);
  if (buyers.length === 0) return null;
  return (
    <Section title="Who buys it">
      <Facts layout="list" className="border-y border-line">
        {buyers.slice(0, 8).map(({ customer, price, daysAgo }) => (
          <Fact key={customer.id} label={<span className="text-body text-ink">{customer.name}</span>}>
            {unitMoney(price)}
            <span className="text-small text-ink-3">, {plural(daysAgo, "day")} ago</span>
          </Fact>
        ))}
      </Facts>
    </Section>
  );
}

/** What a rep would read out on the phone. Nothing in it that a customer should not see. */
function saleLine(sku: Sku, { tier, rules }: Lens): string {
  const { tierPrice } = checkPrice({ sku, qty: 1, tier, rules });
  const stock = BRANCHES.flatMap(({ id, city }) => (sku.stock[id] > 0 ? [`${count(sku.stock[id])} in ${city}`] : []));
  return `${sku.brand} ${sku.mpn}, ${sku.description}, ${unitMoney(tierPrice)} per ${sku.pack?.label ?? sku.uom}. ${
    stock.length > 0 ? `${stock.join(", ")}.` : `Out of stock, ${plural(sku.leadDays, "day")}.`
  }`;
}

async function copySaleLine(sku: Sku, lens: Lens) {
  const text = saleLine(sku, lens);
  toast(
    (await copyText(text))
      ? { title: "Copied", body: text }
      : { title: "Nothing was copied", body: "This browser did not allow it.", tone: "check" },
  );
}

/** Everything the counter knows about one item. */
export function ItemDrawer({
  skuId,
  lens,
  onOpen,
  onClose,
}: {
  skuId: string;
  lens: Lens;
  onOpen: (skuId: string) => void;
  onClose: () => void;
}) {
  const book = useBook();
  const sku = book.sku(skuId);
  const covers = useMemo(() => standsInFor(book, skuId), [book, skuId]);
  if (!sku) {
    return (
      <Drawer open={skuId !== ""} onClose={onClose} title="Not in the catalog">
        <p className="text-ink-2">No item has the number {skuId}. It may have come from a price file that is no longer in use.</p>
      </Drawer>
    );
  }
  return (
    <Drawer
      open
      onClose={onClose}
      title={sku.mpn}
      description={sku.brand}
      footer={
        <Button icon={<Copy className="size-4" />} onClick={() => void copySaleLine(sku, lens)}>
          Copy price and stock
        </Button>
      }
    >
      {/* Another item starts from the top, with one of it. Focus stays off the field, so j and k go on to the next. */}
      <div key={sku.id}>
        <p data-autofocus tabIndex={-1} className="outline-none">
          {sku.description}
        </p>
        <p className="mt-1 text-small text-ink-2">
          {[CATEGORY_BY_ID[sku.category].label, ...attributesOf(sku), sku.pack?.label].filter(Boolean).join(", ")}
        </p>
        {sku.compliance ? <p className="mt-1 text-small text-check">{COMPLIANCE_NOTE[sku.compliance]}</p> : null}

        <Prices sku={sku} lens={lens} />

        <Section title="On hand">
          <Facts layout="list" className="border-y border-line">
            {BRANCHES.map(({ id, city }) => (
              <Fact key={id} label={<span className={clsx("text-body", id === lens.branch && "font-medium text-ink")}>{city}</span>}>
                <span className={clsx(id === lens.branch && "font-medium", sku.stock[id] === 0 && "text-ink-3")}>
                  {sku.stock[id] > 0 ? count(sku.stock[id]) : "None"}
                </span>
              </Fact>
            ))}
            <Fact label={<span className="text-body">From the maker</span>}>{plural(sku.leadDays, "day")}</Fact>
          </Facts>
        </Section>

        <StandIns sku={sku} lens={lens} onOpen={onOpen} />

        {covers.length > 0 ? (
          <Section title="Stands in for">
            <ul className="flex flex-col gap-1.5">
              {covers.map((item) => (
                <li key={item.id}>
                  <ItemLink sku={item} onOpen={onOpen} />
                </li>
              ))}
            </ul>
          </Section>
        ) : null}

        {sku.replaces.length > 0 ? (
          <Section title="Replaces other makers' numbers">
            <ul className="flex flex-wrap gap-x-5 gap-y-1.5">
              {sku.replaces.map(({ brand, mpn }) => (
                <li key={`${brand} ${mpn}`}>
                  <span className="text-ink-2">{brand}</span> {mpn}
                </li>
              ))}
            </ul>
          </Section>
        ) : null}

        {sku.aliases.length > 0 ? (
          <Section title="Contractors also call it">
            <ul className="flex flex-col gap-1">
              {sku.aliases.map((alias) => (
                <li key={alias}>
                  <Quoted>{alias}</Quoted>
                </li>
              ))}
            </ul>
          </Section>
        ) : null}

        <Asked sku={sku} onOpen={onOpen} />
        <Buyers sku={sku} />
      </div>
    </Drawer>
  );
}
