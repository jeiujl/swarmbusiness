import { CATALOG } from "@/data/catalog";
import { CUSTOMERS } from "@/data/customers";
import type { Book, Customer, Sku } from "@/lib/types";

/** A book with constant-time lookups. Everything that needs a SKU or an account asks one of these. */
export interface BookIndex extends Book {
  sku: (id: string | null | undefined) => Sku | null;
  customer: (id: string | null | undefined) => Customer | null;
  /** The item with this maker and number, however someone typed them. */
  named: (brand: string, mpn: string) => Sku | null;
}

/** "qo-120 PCB" and "QO120PCB" are one number. */
const typed = (text: string) => text.toUpperCase().replace(/[\s-]/g, "");

export function indexBook(book: Book): BookIndex {
  const skus = new Map(book.skus.map((sku) => [sku.id, sku]));
  const numbers = new Map(book.skus.map((sku) => [`${typed(sku.brand)}|${typed(sku.mpn)}`, sku]));
  const customers = new Map(book.customers.map((customer) => [customer.id, customer]));
  return {
    ...book,
    sku: (id) => (id ? skus.get(id) : null) ?? null,
    customer: (id) => (id ? customers.get(id) : null) ?? null,
    named: (brand, mpn) => numbers.get(`${typed(brand)}|${typed(mpn)}`) ?? null,
  };
}

/** The catalog and accounts that ship with the demo. */
export const DEMO_BOOK = indexBook({ version: "demo", skus: CATALOG, customers: CUSTOMERS });
