import { z } from "zod";
import { readText } from "@/lib/intake";
import { nextStepLabel, readinessLabel } from "@/lib/labels";
import { orderContext, readiness, workingOrder } from "@/lib/order";
import type { SourceDoc } from "@/lib/types";
import { runEngine } from "@/lib/engine";
import { documentRow, orderAnswer } from "@/server/api/answers";
import { block, DocumentOnFile, DocumentSummary, id, line, Moment, Order, Reading } from "@/server/api/schemas";
import { ORDER_STATUSES } from "@/server/domain";
import { json, MB, oneOf, upload } from "@/server/http/body";
import { pageFrom, pageOf, pageQuery, readCursor } from "@/server/http/cursor";
import { operation } from "@/server/http/operation";
import { ApiProblem, notFound } from "@/server/http/problem";
import { pictureType, transcribe as copyOut } from "@/server/outbound/transcribe";
import { messageOf } from "@/server/services/inbound";
import { filed, MOST_CHARACTERS, readFile } from "@/server/services/intake";
import { listDocuments, orderIdOf } from "@/server/services/lists";
import { fileDocument, readOrder } from "@/server/services/orders";

/** What contractors send: read it once, or take it in and work on it. */

const AccountId = id.nullable().optional().meta({
  description: "The account, when you know it already. null means it is nobody's. Left out, the sender decides.",
});

const WrittenRequest = z
  .strictObject({
    text: block(MOST_CHARACTERS).meta({
      description: "The message, line breaks and all. Headers at the top of a pasted email are recognized.",
      example: "Need for Monday:\n25 QO120\n4 rolls thhn 12 str blk\n10 ea 3/4 pvc ball valve, no subs",
    }),
    subject: line(400).optional(),
    from: z
      .strictObject({ name: line(200), email: z.email("Is not an email address").max(254).optional() })
      .optional()
      .meta({ description: "The domain of the address is what an account is recognized by" }),
    receivedAt: Moment.optional().meta({
      description: 'When it arrived. "By Friday" is counted from here. Left out, now.',
    }),
    customerId: AccountId,
  })
  .meta({ id: "WrittenRequest" });

type WrittenRequest = z.output<typeof WrittenRequest>;

/** Pasted text as a document. What the caller says about it wins over what the text says. */
function documentFrom({ text, subject, from, receivedAt }: WrittenRequest, now: Date): SourceDoc {
  const arrived = receivedAt ? new Date(receivedAt) : now;
  const read = readText(text, arrived);
  return filed(read, {
    ...(subject === undefined ? {} : { title: subject }),
    ...(from === undefined ? {} : { from }),
    ...(receivedAt === undefined ? {} : { receivedAt: arrived.toISOString() }),
    ...(subject !== undefined || from?.email ? { channel: "email" } : {}),
  });
}

export const parse = operation({
  id: "parse",
  method: "POST",
  path: "/parse",
  tag: "Requests",
  summary: "Read a request without storing it",
  description:
    "Text in, priced order out: what the engine found, item by item, with stock, substitutes and margins from your own catalog. Nothing is kept. Use it to try the engine, or from a program that keeps its own orders.",
  access: "read",
  cost: 2,
  body: json(WrittenRequest),
  reply: { status: 200, description: "What the order would look like", schema: Reading },
  problems: ["document-unreadable"],
  run: async ({ body, now, desk }) => {
    const { book, rules } = await desk();
    if (body.customerId && !book.customer(body.customerId)) throw noSuchAccount(body.customerId);
    const document = documentFrom(body, now);
    const result = runEngine(
      {
        text: document.text,
        from: document.from,
        subject: document.title,
        receivedAt: document.receivedAt,
        customerId: body.customerId,
        rules,
      },
      book,
    );
    const customerId = body.customerId === undefined ? result.header.customerId : body.customerId;
    const order = workingOrder(result, {}, orderContext(result, document.receivedAt, rules, customerId, book));
    const state = readiness(order);
    return {
      body: {
        document,
        result,
        order,
        readiness: state,
        label: readinessLabel(state),
        nextStep: nextStepLabel(state, order),
      },
    };
  },
});

const noSuchAccount = (customerId: string) =>
  new ApiProblem("validation-failed", `There is no account ${customerId}.`, {
    errors: [{ path: "customerId", message: "Is not one of your accounts" }],
  });

const FILE_LIMIT = 20 * MB;

export const postDocument = operation({
  id: "createDocument",
  method: "POST",
  path: "/documents",
  tag: "Requests",
  summary: "Take in a request",
  description:
    "Text as JSON, or a file as a form with the field file: PDF, .eml, .docx, .xlsx, .csv, .html or .txt. It is read at once and comes back as an order to work on. Photos and scans need the transcription connection.",
  access: "write",
  cost: 3,
  body: oneOf({
    text: json(WrittenRequest),
    file: upload(
      z.strictObject({
        receivedAt: Moment.optional(),
        customerId: id.optional().meta({ description: "The account, when you know it already" }),
      }),
      { maxBytes: FILE_LIMIT },
    ),
  }),
  work: "steps",
  repeatable: true,
  reply: { status: 201, description: "The order. Its address is in the Location header.", schema: Order },
  problems: ["document-unreadable", "service-refused", "service-unreachable"],
  run: async (context) => {
    const { body, now } = context;
    let doc: SourceDoc;
    let customerId: string | null | undefined;
    if (body.kind === "text") {
      doc = documentFrom(body.value, now);
      customerId = body.value.customerId;
    } else {
      const { file, fields } = body.value;
      const read = await readFile(file, fields.receivedAt ? new Date(fields.receivedAt) : now);
      if (!read.ok) throw new ApiProblem("document-unreadable", read.reason, { extra: { scan: read.scan } });
      doc = filed(read.doc);
      customerId = fields.customerId;
    }
    const order = await context.inOne(async (desk) => {
      if (customerId && !(await desk.desk()).book.customer(customerId)) throw noSuchAccount(customerId);
      return fileDocument(desk, doc, { customerId });
    });
    return { body: orderAnswer(order), headers: { Location: `/api/v1/orders/${order.row.id}` } };
  },
});

export const getDocuments = operation({
  id: "listDocuments",
  method: "GET",
  path: "/documents",
  tag: "Requests",
  summary: "List requests",
  description: "The last to arrive first, each with where its order stands today.",
  access: "read",
  cost: 2,
  query: z.strictObject({ status: z.enum(ORDER_STATUSES).optional(), ...pageQuery(100, 25) }),
  reply: { status: 200, description: "A page of requests", schema: pageOf(DocumentSummary) },
  run: async (context) => {
    const { status, limit, cursor } = context.query;
    const mark = readCursor(cursor, z.tuple([z.iso.datetime(), z.string()]));
    const rows = await listDocuments(context, { status, mark, limit });
    return {
      body: pageFrom(rows, limit, ({ doc }) => [new Date(doc.receivedAt).toISOString(), doc.id], documentRow),
    };
  },
});

export const getDocument = operation({
  id: "getDocument",
  method: "GET",
  path: "/documents/{documentId}",
  tag: "Requests",
  summary: "Read a request",
  description: "The text the engine read, and for mail also what could not be read and whether the sender checks out.",
  access: "read",
  params: z.strictObject({ documentId: id }),
  reply: { status: 200, description: "The request", schema: DocumentOnFile },
  run: async (context) => {
    const { db, caller, params } = context;
    const orderId = await orderIdOf(context, params.documentId);
    if (!orderId) throw notFound("document");
    const { doc, row } = await readOrder(context, orderId);
    const message = await messageOf(db, caller.organization.id, doc.id);
    return {
      body: {
        document: doc,
        orderId,
        status: row.status,
        message: message && {
          id: message.id,
          subject: message.subject,
          senderVerified: message.senderVerified,
          unread: message.unread,
        },
      },
    };
  },
});

const PICTURE_LIMIT = 10 * MB;

export const postTranscribe = operation({
  id: "transcribe",
  method: "POST",
  path: "/transcribe",
  tag: "Requests",
  summary: "Copy the text out of a photo or scan",
  description:
    "Sends the picture to the transcription service and gives back the words on it, unread marks as [?]. It decides nothing: check the text, then send it to POST /documents or POST /parse like any other. JPEG, PNG, WebP, GIF or PDF. Nothing is kept here.",
  access: "write",
  cost: 10,
  needs: "transcription",
  body: upload(z.strictObject({}), { maxBytes: PICTURE_LIMIT }),
  reply: {
    status: 200,
    description: "The text as it stands on the page",
    schema: z.strictObject({ text: z.string() }).meta({ id: "Transcript" }),
  },
  problems: ["document-unreadable", "service-refused", "service-unreachable"],
  run: async ({ body: { file } }) => {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = pictureType(bytes);
    if (!type) {
      throw new ApiProblem(
        "unsupported-type",
        /\.hei[cf]$/i.test(file.name) || /hei[cf]/i.test(file.type)
          ? "This is a HEIC photo, which only Apple devices write. Save it as a JPEG and send that."
          : "Send a JPEG, PNG, WebP, GIF or PDF file.",
      );
    }
    return { body: { text: await copyOut(bytes, type) } };
  },
});
