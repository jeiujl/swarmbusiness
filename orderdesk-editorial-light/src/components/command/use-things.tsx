"use client";

import { Building2, FileText, Mail, MessageSquareText, Package, ReceiptText } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useMemo } from "react";
import { TIER_LABEL } from "@/data/categories";
import { BRANCH_BY_ID } from "@/data/company";
import { money, unitMoney } from "@/lib/format";
import { standingLabel, useGoTo, useInbox, type InboxRow } from "@/lib/inbox";
import { stockLabel } from "@/lib/labels";
import { checkPrice } from "@/lib/pricing";
import { searchAccounts, searchItems, type ItemHit } from "@/lib/search";
import { checkStock } from "@/lib/stock";
import { useBook, useMe, useOrder, useQuotes, useRules } from "@/lib/store";
import type { BranchId, Channel, Customer, Quote, Tier } from "@/lib/types";
import type { Entry, EntryGroup } from "./entry";

const CHANNEL_ICON: Record<Channel, Entry["icon"]> = {
  email: Mail,
  pdf: FileText,
  text: MessageSquareText,
};

/** Whose price and whose shelf to quote: the order being worked on, or a standard account at my branch. */
export function useCounter(): { customer: Customer | null; tier: Tier; branch: BranchId } {
  const pathname = usePathname();
  const me = useMe();
  const open = useOrder();
  const onBench = pathname === "/" || pathname.startsWith("/rfq/");
  return onBench && open
    ? { customer: open.order.customer, tier: open.order.tier, branch: open.order.branch }
    : { customer: null, tier: "standard", branch: me.branch };
}

const allIn = (words: string[], ...texts: (string | null | undefined)[]): boolean => {
  const text = texts.filter(Boolean).join(" ").toLowerCase();
  return words.every((word) => text.includes(word));
};

const digits = (text: string) => text.replace(/\D/g, "");

/** Requests, quotes, accounts and items as rows, and the search across all of them. */
export function useThings() {
  const router = useRouter();
  const goTo = useGoTo();
  const book = useBook();
  const rules = useRules();
  const rows = useInbox(true);
  const quotes = useQuotes();
  const { customer, tier, branch } = useCounter();

  return useMemo(() => {
    const asItem = ({ sku, via }: ItemHit): Entry => {
      const stock = checkStock({ sku, qty: 1, branch, needByDays: null });
      const price = checkPrice({ sku, qty: 1, tier, rules, lastPaid: customer?.lastPaid[sku.id]?.price });
      return {
        key: `item:${sku.id}`,
        icon: Package,
        title: sku.mpn,
        detail: via ? `${sku.description}, for ${via}` : sku.description,
        end: (
          <>
            <span className="w-24 text-right max-sm:hidden">{stockLabel(stock)}</span>
            <span className="text-right text-ink sm:w-20">{unitMoney(price.recommended)}</span>
          </>
        ),
        subject: { kind: "item", id: sku.id },
        run: () => router.push(`/catalog?item=${encodeURIComponent(sku.id)}`),
      };
    };
    const asRequest = (row: InboxRow): Entry => ({
      key: `request:${row.id}`,
      icon: CHANNEL_ICON[row.doc.channel],
      title: row.doc.title,
      detail: row.open?.order.customer?.name ?? row.doc.from?.name,
      end: standingLabel(row),
      subject: { kind: "request", id: row.id },
      run: () => goTo(row.id),
    });
    const asQuote = (quote: Quote): Entry => ({
      key: `quote:${quote.id}`,
      icon: ReceiptText,
      title: quote.id,
      detail: quote.customer.name,
      end: <span className="text-ink">{money(quote.totals.total)}</span>,
      subject: { kind: "quote", id: quote.id },
      run: () => router.push(`/quotes/${quote.id}`),
    });
    const asAccount = (account: Customer): Entry => ({
      key: `account:${account.id}`,
      icon: Building2,
      title: account.name,
      detail: `${account.trade}, ${BRANCH_BY_ID[account.branch].city}`,
      end: TIER_LABEL[account.tier],
      subject: { kind: "account", id: account.id },
      run: () => router.push(`/inbox?owner=all&state=all&q=${encodeURIComponent(account.name)}`),
    });

    /** The row for something picked before. Null when it is gone. */
    const byKey = (key: string): Entry | null => {
      const [kind, id] = [key.slice(0, key.indexOf(":")), key.slice(key.indexOf(":") + 1)];
      if (kind === "item") {
        const sku = book.sku(id);
        return sku && asItem({ sku, via: null });
      }
      if (kind === "request") {
        const row = rows.find((r) => r.id === id);
        return row ? asRequest(row) : null;
      }
      if (kind === "quote") {
        const quote = quotes.find((q) => q.id === id);
        return quote ? asQuote(quote) : null;
      }
      const account = kind === "account" ? book.customer(id) : null;
      return account && asAccount(account);
    };

    const search = (query: string): EntryGroup[] => {
      const words = query.toLowerCase().split(/\s+/).filter(Boolean);
      if (words.length === 0) return [];
      const number = digits(query);
      const isId = number.length >= 4 && /^\s*(rfq|q)?[\s-]*\d+\s*$/i.test(query);
      const requests = rows.filter((row) =>
        allIn(words, row.id, row.doc.title, row.doc.from?.name, row.open?.order.customer?.name),
      );
      const filed = quotes.filter((q) => allIn(words, q.id, q.customer.name, q.po, q.job));
      const groups: (EntryGroup & { exact: boolean })[] = [
        {
          heading: "Requests",
          exact: isId && requests.some((row) => digits(row.id) === number),
          entries: requests.slice(0, 5).map(asRequest),
        },
        {
          heading: "Quotes",
          exact: isId && filed.some((quote) => digits(quote.id) === number),
          entries: filed.slice(0, 5).map(asQuote),
        },
        { heading: "Accounts", exact: false, entries: searchAccounts(book, query, 4).map(asAccount) },
        {
          heading: customer
            ? `Catalog, at ${customer.name}'s price`
            : `Catalog, ${TIER_LABEL[tier].toLowerCase()} prices at ${BRANCH_BY_ID[branch].city}`,
          exact: false,
          entries: searchItems(book, query, 8).map(asItem),
        },
      ];
      return groups
        .filter((group) => group.entries.length > 0)
        .sort((a, b) => Number(b.exact) - Number(a.exact));
    };

    return { byKey, search };
  }, [book, rules, rows, quotes, customer, tier, branch, router, goTo]);
}
