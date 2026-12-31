import { CATALOG } from "@/data/catalog";
import { DEFAULT_BRAND, PEOPLE } from "@/data/company";
import { CUSTOMERS } from "@/data/customers";
import { oursFrom } from "@/lib/ours";
import type { Book, Customer, Sku } from "@/lib/types";

/** A book with constant-time lookups. Everything that needs a SKU or an account asks one of these. */
export interface BookIndex extends Book {
  sku: (id: string | null | undefined) => Sku | null;
  customer: (id: string | null | undefined) => Customer | null;
}

export function indexBook(book: Book): BookIndex {
  const skus = new Map(book.skus.map((sku) => [sku.id, sku]));
  const customers = new Map(book.customers.map((customer) => [customer.id, customer]));
  return {
    ...book,
    sku: (id) => (id ? skus.get(id) : null) ?? null,
    customer: (id) => (id ? customers.get(id) : null) ?? null,
  };
}

/** The catalog and accounts that ship with the demo. */
export const DEMO_BOOK = indexBook({ version: "demo", skus: CATALOG, customers: CUSTOMERS, ours: oursFrom([DEFAULT_BRAND.email], PEOPLE.map(({ name }) => name)) });
