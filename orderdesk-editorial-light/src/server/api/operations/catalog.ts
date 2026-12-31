import { z } from "zod";
import { searchAccounts, searchItems } from "@/lib/search";
import { ACCOUNT_CHANGES, ITEM_CHANGES, PRICE_FILE, RULE_CHANGES } from "@/server/api/examples";
import {
  Account,
  AccountChange,
  Category,
  FoundItem,
  Item,
  ItemChange,
  ItemsReceipt,
  id,
  line,
  MarginRule,
} from "@/server/api/schemas";
import { CATEGORY_IDS } from "@/server/domain";
import { json, MB, oneOf, plainText } from "@/server/http/body";
import { pageFrom, pageOf, pageQuery, readCursor } from "@/server/http/cursor";
import { operation } from "@/server/http/operation";
import { readCustomers, readItems } from "@/server/services/book";
import {
  changeCustomers,
  changeItems,
  changeRules,
  customerIds,
  importPriceFile,
  itemIds,
  readCustomer,
  readItem,
  removeItem,
} from "@/server/services/catalog";

/** The catalog, the accounts and the margin rules that every order is worked out from. */

const flag = (description: string) =>
  z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true")
    .meta({ description });

const search = (example: string) =>
  line(200).optional().meta({
    description: "Words, a part number or a piece of one. The best hits, on one page.",
    example,
  });

export const getItems = operation({
  id: "listItems",
  method: "GET",
  path: "/items",
  tag: "Catalog",
  summary: "List or search the catalog",
  description:
    "In order of your item numbers, or the best hits for q. A search understands other makers' part numbers and the names people use, and says in via what it found an item by.",
  access: "read",
  query: z.strictObject({ q: search("45/5 round cap"), category: Category.optional(), ...pageQuery(200, 50) }),
  reply: { status: 200, description: "A page of items", schema: pageOf(FoundItem) },
  run: async (context) => {
    const { q, category, limit, cursor } = context.query;
    if (q) {
      const { book } = await context.desk();
      const hits = searchItems(book, q, category ? book.skus.length : limit)
        .filter(({ sku }) => !category || sku.category === category)
        .slice(0, limit);
      return { body: { data: hits.map(({ sku, via }) => (via ? { ...sku, via } : sku)), next: null } };
    }
    const mark = readCursor(cursor, z.tuple([z.string()]));
    const ids = await itemIds(context, { category, after: mark?.[0], limit: limit + 1 });
    const rows = await readItems(context.db, context.caller.organization.id, ids);
    return { body: pageFrom(rows, limit, (sku) => [sku.id], (sku) => sku) };
  },
});

export const getItem = operation({
  id: "getItem",
  method: "GET",
  path: "/items/{itemId}",
  tag: "Catalog",
  summary: "Read an item",
  description: "Everything on file about it: cost and list price, stock by branch, the numbers people write for it, and what can stand in for it.",
  access: "read",
  params: z.strictObject({ itemId: id.meta({ example: "SQD-QO120" }) }),
  reply: { status: 200, description: "The item", schema: Item },
  run: async (context) => ({ body: await readItem(context, context.params.itemId) }),
});

const PRICE_FILE_LIMIT = 10 * MB;

export const putItems = operation({
  id: "saveItems",
  method: "PUT",
  path: "/items",
  tag: "Catalog",
  summary: "Add or change items",
  description:
    "As JSON, the way to sync from an ERP: send only what is different, and stock for the branches that moved. As text/csv, a vendor's price file with whatever columns it has: they are recognized by their headings and contents. Either way everything is saved or nothing is, unless skipProblems says otherwise. Floors rest on the catalog, so a call made for a rep cannot add an item, or change the cost, category, selling unit, pack, part number, maker, description, substitutes, replaced numbers or compliance of one. Stock, lead time, aliases and list price are open to everybody. A second item with the same maker and part number is refused, whoever asks. Open orders are worked out again with the new figures, approved ones stay as they are.",
  access: "write",
  cost: 10,
  query: z.strictObject({
    dryRun: flag("Say what would happen, and change nothing"),
    skipProblems: flag("For a price file: save the good rows and leave out the ones with a problem"),
    acceptBigMoves: flag("For a price file: also take costs that are three times off today's"),
    brand: line(80).optional().meta({
      description: "For a price file: who makes the new items, when no column says so",
    }),
  }),
  body: oneOf({
    items: json(
      z.strictObject({ items: z.array(ItemChange).min(1).max(10_000) }).meta({ id: "ItemChanges" }),
      { maxBytes: PRICE_FILE_LIMIT, example: ITEM_CHANGES },
    ),
    file: plainText("text/csv", { maxBytes: PRICE_FILE_LIMIT, example: PRICE_FILE }),
  }),
  work: "whole",
  repeatable: true,
  reply: { status: 200, description: "What was done", schema: ItemsReceipt },
  problems: ["manager-required"],
  run: async (context) => {
    const { body, query } = context;
    return {
      body:
        body.kind === "items"
          ? await changeItems(context, body.value.items, query.dryRun)
          : await importPriceFile(context, body.value, query),
    };
  },
});

export const deleteItem = operation({
  id: "removeItem",
  method: "DELETE",
  path: "/items/{itemId}",
  tag: "Catalog",
  summary: "Take an item out of the catalog",
  description: "Requests no longer match it and nothing offers it as a substitute. Quotes that have it stay as they are. A call made for a rep cannot do this: bought in under the same number, the part would cost whatever somebody types.",
  access: "write",
  params: z.strictObject({ itemId: id.meta({ example: "SQD-QO120" }) }),
  work: "whole",
  reply: { status: 204, description: "It is gone" },
  problems: ["manager-required"],
  run: async (context) => {
    await removeItem(context, context.params.itemId);
    return {};
  },
});

export const getCustomers = operation({
  id: "listCustomers",
  method: "GET",
  path: "/customers",
  tag: "Catalog",
  summary: "List or search accounts",
  description: "By name, id, contact or email domain. Without q, every account in the order of their ids, a page at a time.",
  access: "read",
  query: z.strictObject({ q: search("dorsey"), ...pageQuery(200, 50) }),
  reply: { status: 200, description: "A page of accounts", schema: pageOf(Account) },
  run: async (context) => {
    const { q, limit, cursor } = context.query;
    if (q) {
      const { book } = await context.desk();
      return { body: { data: searchAccounts(book, q, limit), next: null } };
    }
    const mark = readCursor(cursor, z.tuple([z.string()]));
    const ids = await customerIds(context, { after: mark?.[0], limit: limit + 1 });
    const rows = await readCustomers(context.db, context.caller.organization.id, context.now, ids);
    return { body: pageFrom(rows, limit, (customer) => [customer.id], (customer) => customer) };
  },
});

export const getCustomer = operation({
  id: "getCustomer",
  method: "GET",
  path: "/customers/{customerId}",
  tag: "Catalog",
  summary: "Read an account",
  description: "With its tier, its terms, its contacts, and the last price it paid for each item, which is what a line without a price is offered at.",
  access: "read",
  params: z.strictObject({ customerId: id.meta({ example: "C-1042" }) }),
  reply: { status: 200, description: "The account", schema: Account },
  run: async (context) => ({ body: await readCustomer(context, context.params.customerId) }),
});

export const putCustomers = operation({
  id: "saveCustomers",
  method: "PUT",
  path: "/customers",
  tag: "Catalog",
  summary: "Add or change accounts",
  description:
    "Send only what is different. domains decide which account a sender belongs to, and lastPaid is what an account is offered again when no price was asked for. A call made for a rep cannot set a tier, make an account tax exempt, or change the branch, the payment terms or the credit hold of one on file: prices, sales tax and payment rest on them. A new account starts as counter there. Accounts are never deleted, because orders and quotes refer to them.",
  access: "write",
  cost: 10,
  body: json(
    z
      .strictObject({ customers: z.array(AccountChange).min(1).max(5_000) })
      .meta({ id: "AccountChanges" }),
    { maxBytes: PRICE_FILE_LIMIT, example: ACCOUNT_CHANGES },
  ),
  work: "whole",
  repeatable: true,
  reply: {
    status: 200,
    description: "What was done",
    schema: z
      .strictObject({ added: z.number().int(), changed: z.number().int(), unchanged: z.number().int() })
      .meta({ id: "AccountsReceipt" }),
  },
  problems: ["manager-required"],
  run: async (context) => ({ body: await changeCustomers(context, context.body.customers) }),
});

const RulesList = z.strictObject({ data: z.array(MarginRule) });

export const getRules = operation({
  id: "listMarginRules",
  method: "GET",
  path: "/margin-rules",
  tag: "Catalog",
  summary: "Read the margin rules",
  description: "The margin to aim for and the floor, for each category and tier, as fractions of the price: 0.27 is 27%. Nobody goes under a floor without a manager.",
  access: "read",
  reply: { status: 200, description: "One rule for every category", schema: RulesList },
  run: async ({ desk }) => {
    const { rules } = await desk();
    return { body: { data: CATEGORY_IDS.map((category) => rules[category]) } };
  },
});

export const putRules = operation({
  id: "saveMarginRules",
  method: "PUT",
  path: "/margin-rules",
  tag: "Catalog",
  summary: "Change the margin rules",
  description:
    "Needs the admin scope, and no call made for a rep can do it: a floor a rep can move is not a floor. Categories you leave out stay as they are. Open orders are checked against the new floors at once.",
  access: "admin",
  body: json(z.strictObject({ rules: z.array(MarginRule).min(1).max(CATEGORY_IDS.length) }), {
    example: RULE_CHANGES,
  }),
  work: "whole",
  reply: { status: 200, description: "One rule for every category", schema: RulesList },
  problems: ["manager-required"],
  run: async (context) => ({ body: { data: await changeRules(context, context.body.rules) } }),
});
