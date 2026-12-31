import { z } from "zod";
import type { LineDecision } from "@/lib/types";
import { exceptionRow, orderAnswer, quoteAnswer } from "@/server/api/answers";
import { CLOSING, LINE_CHANGE, ORDER_CHANGE, PRICE_ANSWER, PRICE_ASK } from "@/server/api/examples";
import {
  block,
  Day,
  ExceptionInQueue,
  id,
  line,
  Order,
  Quantity,
  QuoteOnFile,
  SourcedItem,
  UnitPrice,
} from "@/server/api/schemas";
import { DELIVERY_METHODS, EXCEPTION_STATUSES } from "@/server/domain";
import { json } from "@/server/http/body";
import { pageFrom, pageOf, pageQuery, readCursor } from "@/server/http/cursor";
import { operation } from "@/server/http/operation";
import { listExceptions } from "@/server/services/lists";
import {
  acceptLine,
  answerPrice,
  approveOrder,
  askForPrice,
  changeAccount,
  changeDetails,
  closeOrder,
  decideLine,
  readOrder,
  reviseOrder,
} from "@/server/services/orders";

/** Working on an order. Every call that changes one answers with the order as it stands afterwards. */

const OrderPath = z.strictObject({ orderId: id });
const LinePath = z.strictObject({
  orderId: id,
  lineId: id.meta({ description: "L1, L2 and so on, as in lines", example: "L1" }),
});

const asItStands = { status: 200, description: "The order as it stands now", schema: Order } as const;

export const getOrder = operation({
  id: "getOrder",
  method: "GET",
  path: "/orders/{orderId}",
  tag: "Orders",
  summary: "Read an order",
  description:
    "The document, what was read from it, what people decided and what it comes to at today's stock and prices. Once approved it stays as it was on that day.",
  access: "read",
  params: OrderPath,
  reply: asItStands,
  run: async (context) => ({ body: orderAnswer(await readOrder(context, context.params.orderId)) }),
});

const OrderDetails = z
  .strictObject({
    delivery: z.enum(DELIVERY_METHODS),
    rush: z.boolean().meta({ description: "It goes by rush courier. It only costs something when it is delivered" }),
    needBy: Day.nullable().meta({ description: "Not a day that has passed" }),
    shipTo: block(400).nullable().meta({ description: "null means the address on the account" }),
    po: line(120).nullable(),
    job: line(200).nullable(),
    contact: line(200).nullable(),
    company: line(160).nullable().meta({ description: "Who a quote is for that goes to no account. An account always goes by its own name" }),
  })
  .partial()
  .refine((change) => Object.keys(change).length > 0, { error: "Change at least one field" })
  .meta({ id: "OrderDetails", description: "What you leave out stays as it is, and null takes it off the order" });

export const patchOrder = operation({
  id: "changeOrder",
  method: "PATCH",
  path: "/orders/{orderId}",
  tag: "Orders",
  summary: "Set the account, or what the customer said afterwards",
  description:
    "For another account, prices, floors and substitutes are worked out again. details is what they told you and did not write: how and when it goes, where to, and the PO. The freight, the tax and the days follow. Decisions made on the lines stay.",
  access: "write",
  params: OrderPath,
  body: json(
    z
      .strictObject({
        customerId: id.nullable().optional().meta({ description: "One of your accounts, or null for nobody's" }),
        detect: z.literal(true).optional().meta({ description: "Go back to what the sender's address says" }),
        details: OrderDetails.nullable().optional().meta({ description: "null goes back to what the customer wrote" }),
      })
      .refine((change) => Object.keys(change).length > 0, { error: "Send customerId, detect or details" })
      .refine((change) => change.customerId === undefined || !change.detect, {
        path: ["detect"],
        error: "Send either customerId or detect",
      })
      .meta({ id: "OrderChange" }),
    { example: ORDER_CHANGE },
  ),
  work: "whole",
  reply: asItStands,
  problems: ["order-approved", "order-closed"],
  run: async (context) => {
    const { params, body } = context;
    const moved = body.detect || body.customerId !== undefined ? await changeAccount(context, params.orderId, body.customerId) : null;
    const told = body.details === undefined ? null : await changeDetails(context, params.orderId, body.details);
    return { body: orderAnswer((told ?? moved)!) };
  },
});

const LineChange = z
  .strictObject({
    skuId: id.nullable().meta({ description: "The item it means. Drops the price agreed for another item." }),
    sourced: SourcedItem.nullable().meta({ description: "A part you do not carry, bought in for this order" }),
    notCarried: z.boolean().nullable().meta({
      description: "true says that you do not carry what the line asks for, whatever it was read as. The line has no item then, and the quote says so under notQuoted",
    }),
    qty: Quantity.nullable().meta({ description: "In the item's own unit" }),
    price: UnitPrice.nullable().meta({
      description:
        "Under the floor it stays open, and approving the order goes back to the recommended price, unless a manager allows it: POST /orders/{orderId}/exceptions",
    }),
    acceptShort: z
      .boolean()
      .nullable()
      .meta({ description: "Quote the item at its lead time instead of the substitute" }),
    approved: z.boolean().nullable().meta({ description: "The line is right as it stands. This settles a line that is only to be checked" }),
    removed: z.boolean().nullable().meta({
      description: "true leaves the line off the quote. false puts back a line that the customer's own words took off (leftOff on the line)",
    }),
  })
  .partial()
  .refine((change) => Object.keys(change).length > 0, { error: "Change at least one field" })
  .refine((change) => !(change.skuId && change.sourced), {
    path: ["sourced"],
    error: "A line is either an item of yours or a part that is bought in. Send one of the two",
  })
  .refine((change) => !(change.notCarried && (change.skuId || change.sourced)), {
    path: ["notCarried"],
    error: "A line that you do not carry has no item. Send notCarried by itself",
  })
  .meta({
    id: "LineChange",
    description: "Only what you want to change. null takes a decision back, so the line stands as it was read.",
  });

/** null in a call is undefined on the line: the decision is taken back. */
const toDecision = (change: z.output<typeof LineChange>): Omit<LineDecision, "exception"> =>
  Object.fromEntries(Object.entries(change).map(([field, value]) => [field, value ?? undefined]));

export const patchLine = operation({
  id: "decideLine",
  method: "PATCH",
  path: "/orders/{orderId}/lines/{lineId}",
  tag: "Orders",
  summary: "Decide on a line",
  description:
    "Changes the item, the quantity or the price, buys a part in, or leaves the line off. What you leave out stays as it is, and null takes a decision back. A line that was read and is not certain, which has an issue of the severity check, holds the whole order until somebody has looked at it. When it is right as it stands, send approved: true. When it is not, send another skuId or qty. A price under the floor stays open, and an exception for a manager to answer is asked for with POST /orders/{orderId}/exceptions.",
  access: "write",
  params: LinePath,
  body: json(LineChange, { example: LINE_CHANGE }),
  work: "whole",
  reply: asItStands,
  problems: ["order-approved", "order-closed"],
  run: async (context) => {
    const { params, body } = context;
    return {
      body: orderAnswer(await decideLine(context, params.orderId, params.lineId, toDecision(body))),
    };
  },
});

export const postAccept = operation({
  id: "acceptLine",
  method: "POST",
  path: "/orders/{orderId}/lines/{lineId}/accept",
  tag: "Orders",
  summary: "Accept what is recommended for a line",
  description: "Takes the substitute, holds the price at the floor or confirms the match, whichever the line is open for.",
  access: "write",
  params: LinePath,
  work: "whole",
  reply: asItStands,
  problems: ["order-approved", "order-closed"],
  run: async (context) => {
    const { orderId, lineId } = context.params;
    return { body: orderAnswer(await acceptLine(context, orderId, lineId)) };
  },
});

export const postException = operation({
  id: "askForPrice",
  method: "POST",
  path: "/orders/{orderId}/exceptions",
  tag: "Orders",
  summary: "Ask for a price under the floor",
  description:
    "The order waits until a manager answers. When a manager asks, it is granted at once. Asking again for the same line replaces the earlier ask.",
  access: "write",
  params: OrderPath,
  body: json(
    z
      .strictObject({
        lineId: id.meta({ description: "L1, L2 and so on, as in lines" }),
        price: UnitPrice.meta({ description: "Per selling unit, under the floor" }),
        reason: block(500).refine((text) => text.trim() !== "", { error: "Cannot be empty" }),
      })
      .meta({ id: "PriceAsk" }),
    { example: PRICE_ASK },
  ),
  work: "whole",
  repeatable: true,
  reply: { ...asItStands, status: 201 },
  problems: ["order-approved", "order-closed", "exception-not-needed"],
  run: async (context) => {
    const { lineId, ...ask } = context.body;
    const { order } = await askForPrice(context, context.params.orderId, lineId, ask);
    return { body: orderAnswer(order) };
  },
});

export const getExceptions = operation({
  id: "listExceptions",
  method: "GET",
  path: "/exceptions",
  tag: "Orders",
  summary: "List prices waiting for a manager",
  description:
    "The longest wait first, with the line each one is about. An ask that a change to the line or to the catalog has overtaken is not among them.",
  access: "read",
  cost: 2,
  query: z.strictObject({
    status: z.enum(EXCEPTION_STATUSES).default("waiting"),
    ...pageQuery(100, 25),
  }),
  reply: { status: 200, description: "A page of asks", schema: pageOf(ExceptionInQueue) },
  run: async (context) => {
    const { status, limit, cursor } = context.query;
    const mark = readCursor(cursor, z.tuple([z.iso.datetime(), z.string()]));
    const rows = await listExceptions(context, { status, mark, limit });
    return { body: pageFrom(rows, limit, (row) => [row.askedAt, row.id], exceptionRow) };
  },
});

export const postAnswer = operation({
  id: "answerPrice",
  method: "POST",
  path: "/exceptions/{exceptionId}/answer",
  tag: "Orders",
  summary: "Answer a price exception",
  description:
    "For managers only: use a manager's own key, or name the manager in the OrderDesk-Person header. A yes sets the price on the line.",
  access: "write",
  params: z.strictObject({ exceptionId: id }),
  body: json(
    z
      .strictObject({
        approved: z.boolean(),
        granted: UnitPrice.optional().meta({ description: "Another price than the one asked for" }),
        note: block(500).optional(),
      })
      .refine((answer) => answer.approved || answer.granted === undefined, {
        path: ["granted"],
        error: "Only goes with a yes",
      })
      .meta({ id: "PriceAnswer" }),
    { example: PRICE_ANSWER },
  ),
  work: "whole",
  reply: asItStands,
  problems: ["manager-required", "exception-answered", "order-approved", "order-closed"],
  run: async (context) => ({
    body: orderAnswer(await answerPrice(context, context.params.exceptionId, context.body)),
  }),
});

export const postApprove = operation({
  id: "approveOrder",
  method: "POST",
  path: "/orders/{orderId}/approve",
  tag: "Orders",
  summary: "Approve an order",
  description:
    "Accepts every fix that is still open, such as a substitute for a short item or a price brought back over the floor, and files the quote under the next number. Refused while a line still needs a person or a manager: readiness and nextStep in the answer say which. Approving a reopened order files the next revision of its quote.",
  access: "write",
  params: OrderPath,
  work: "whole",
  repeatable: true,
  reply: { status: 201, description: "The quote. Its address is in the Location header.", schema: QuoteOnFile },
  problems: ["order-not-ready", "order-approved", "order-closed"],
  run: async (context) => {
    const { quote } = await approveOrder(context, context.params.orderId);
    return {
      body: await quoteAnswer(context, quote.id),
      headers: { Location: `/api/v1/quotes/${quote.id}` },
    };
  },
});

export const postClose = operation({
  id: "closeOrder",
  method: "POST",
  path: "/orders/{orderId}/close",
  tag: "Orders",
  summary: "Close an order without a quote",
  description:
    "Takes it off the open list: a thank-you note, a duplicate, or a request somebody takes on elsewhere. Nothing is lost, and POST /orders/{orderId}/revise opens it again.",
  access: "write",
  params: OrderPath,
  body: json(
    z
      .strictObject({ reason: line(300).meta({ description: "For whoever wonders later why there is no quote" }) })
      .meta({ id: "Closing" }),
    { example: CLOSING },
  ),
  work: "whole",
  repeatable: true,
  reply: asItStands,
  problems: ["order-approved", "order-closed"],
  run: async (context) => ({
    body: orderAnswer(await closeOrder(context, context.params.orderId, context.body.reason)),
  }),
});

export const postRevise = operation({
  id: "reviseOrder",
  method: "POST",
  path: "/orders/{orderId}/revise",
  tag: "Orders",
  summary: "Reopen an approved or closed order",
  description:
    "The decisions are kept, and the lines are worked out again at today's stock and prices. A quote on file stands until the order is approved again.",
  access: "write",
  params: OrderPath,
  work: "whole",
  reply: asItStands,
  problems: ["order-open"],
  run: async (context) => ({ body: orderAnswer(await reviseOrder(context, context.params.orderId)) }),
});
