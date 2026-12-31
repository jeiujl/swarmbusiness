import clsx from "clsx";
import { Paperclip } from "lucide-react";
import type { ReactNode } from "react";
import type { EngineResult, Rfq, SourceDoc } from "@/lib/types";
import { SourceText } from "./source-text";

/** What can be drawn before the page knows today's date. */
export type SheetDoc = Omit<SourceDoc, "id" | "receivedAt">;

/** A seed request as paper: everything but the date, which only the browser knows. */
export const sheetOf = ({ channel, subject, from, body, attachment }: Rfq): SheetDoc => ({
  origin: "rfq",
  channel,
  title: subject,
  from,
  text: body,
  attachment,
});

interface SheetProps {
  doc: SheetDoc;
  /** "Today, 7:42 AM". Null in server HTML. */
  received: string | null;
  result: EngineResult | null;
  sweeping?: boolean;
  /** Their subject heads the page, unless the page has a heading of its own. */
  heading?: "h1" | "h2";
}

export type Look = "email" | "message" | "form" | "scan" | "plain";

/** A request is shown as the thing it arrived as. */
export function lookOf(doc: SheetDoc): Look {
  if (doc.attachment) return doc.attachment.kind === "scan" ? "scan" : "form";
  if (doc.channel === "email" && doc.from) return "email";
  return doc.channel === "text" && doc.from ? "message" : "plain";
}

type HeaderProps = Pick<SheetProps, "doc" | "received" | "heading">;

/** In a narrow pane the words get the room. */
const MARGINS = "px-7 @max-[28rem]/source:px-5 @max-[22rem]/source:px-3.5";
/** The same on a scan, which is drawn smaller with everything on it. */
const SCAN_MARGINS = "px-[2.3em] pt-[3em] pb-[4.6em] @max-[28rem]/source:px-[1.6em] @max-[22rem]/source:px-[1.2em]";

/** Holds its line while the date is still unknown, so nothing moves when it arrives. */
const When = ({ received }: { received: string | null }) => <span>{received ?? "\u00a0"}</span>;

/** "Text message, yesterday, 2:20 PM" */
const midSentence = (received: string) => received.replace(/^(Today|Yesterday)/, (day) => day.toLowerCase());

function Paper({
  children,
  tilt,
  className,
}: {
  children: ReactNode;
  /** How askew it lay on the glass, in degrees. The thread follows it. */
  tilt?: number;
  className?: string;
}) {
  return (
    <article
      data-tilt={tilt}
      style={tilt ? { rotate: `${tilt}deg` } : undefined}
      className={clsx("mx-auto w-full max-w-[680px] rounded-sheet bg-paper shadow-paper", className)}
    >
      {children}
    </article>
  );
}

const Sender = ({ from }: { from: SheetDoc["from"] }) => {
  const [mailbox, domain] = from?.email?.split("@") ?? [];
  return from ? (
    <>
      <span className="text-ink">{from.name}</span>
      {domain ? (
        <span className="wrap-anywhere">
          {" "}
          {mailbox}@<wbr />
          {domain}
        </span>
      ) : null}
    </>
  ) : null;
};

function EmailHeader({ doc, received, heading: Heading = "h1" }: HeaderProps) {
  return (
    <header className={clsx("border-b border-line pt-6 pb-4", MARGINS)}>
      <Heading className="font-serif text-heading font-semibold text-pretty">{doc.title}</Heading>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-small text-ink-2">
        <dt className="text-ink-3">From</dt>
        <dd className="min-w-0">
          <Sender from={doc.from} />
        </dd>
        <dt className="text-ink-3">Received</dt>
        <dd>
          <When received={received} />
        </dd>
      </dl>
    </header>
  );
}

/** The email a PDF came with, clipped to the top of it. */
function CoverNote({ doc, received, heading: Heading = "h1" }: HeaderProps) {
  return (
    <aside
      aria-label="Email it came with"
      className={clsx("mx-auto mb-4 w-full max-w-[680px] rounded-sheet border border-line bg-paper py-4", MARGINS)}
    >
      <p className="text-small text-ink-2">
        <Sender from={doc.from} />
      </p>
      <p className="text-small text-ink-3">
        <When received={received} />
      </p>
      <Heading className="mt-1.5 font-serif text-lead font-semibold text-pretty">{doc.title}</Heading>
      {doc.attachment!.cover ? (
        <p className="mt-1 font-serif text-body whitespace-pre-line text-ink-2">{doc.attachment!.cover}</p>
      ) : null}
      <p className="mt-2.5 flex items-center gap-1.5 text-small text-ink-2">
        <Paperclip aria-hidden="true" className="size-3.5 shrink-0" />
        <span className="min-w-0 truncate">{doc.attachment!.filename}</span>
      </p>
    </aside>
  );
}

/** A file opened here by hand. Nothing came with it but its name. */
function FileName({ doc, received, heading: Heading = "h1" }: HeaderProps) {
  return (
    <header className="mx-auto mb-3 flex w-full max-w-[680px] items-baseline gap-x-2 px-1">
      <Paperclip aria-hidden="true" className="size-3.5 shrink-0 self-center text-ink-3" />
      <Heading className="min-w-0 font-medium wrap-anywhere">{doc.title}</Heading>
      <p className="ml-auto shrink-0 text-small text-ink-3">
        <When received={received && `Opened ${midSentence(received)}`} />
      </p>
    </header>
  );
}

const AttachmentHeader = (props: HeaderProps) =>
  props.doc.origin === "file" ? <FileName {...props} /> : <CoverNote {...props} />;

/** Toner specks and the dark edge every shop copier leaves. */
export const TONER =
  "before:pointer-events-none before:absolute before:inset-0 before:bg-[url('/paper/toner.svg')] before:opacity-60 before:mix-blend-multiply";

const BODY = "font-serif text-[0.9375rem] leading-6";

export function Sheet({ doc, received, result, sweeping, heading: Heading = "h1" }: SheetProps) {
  const text = { text: doc.text, result, sweeping };
  switch (lookOf(doc)) {
    case "email":
      return (
        <Paper>
          <EmailHeader doc={doc} received={received} heading={Heading} />
          <SourceText {...text} className={clsx(BODY, MARGINS, "pt-5 pb-9")} />
        </Paper>
      );
    case "message":
      return (
        <article className="mx-auto w-full max-w-[560px]">
          <header className="border-b border-line-2 pb-3">
            <Heading className="text-lead font-semibold">{doc.from!.name}</Heading>
            <p className="text-small text-ink-2">Text message{received ? `, ${midSentence(received)}` : ""}</p>
          </header>
          <SourceText {...text} layout="message" className="pt-2 font-serif text-lead" />
        </article>
      );
    case "form":
      return (
        <>
          <AttachmentHeader doc={doc} received={received} heading={Heading} />
          <Paper>
            <SourceText {...text} className={clsx("pt-8 pb-10 font-serif text-body leading-5.5", MARGINS)} />
          </Paper>
        </>
      );
    case "scan":
      return (
        <>
          <AttachmentHeader doc={doc} received={received} heading={Heading} />
          <Paper tilt={-0.6} className={clsx("relative overflow-hidden bg-well", TONER)}>
            <SourceText
              {...text}
              layout="typed"
              className={clsx("font-typed text-micro leading-[1.66] font-bold text-ink-2", SCAN_MARGINS)}
            />
          </Paper>
        </>
      );
    case "plain":
      return (
        <Paper>
          <Heading className="sr-only">{doc.title}</Heading>
          <SourceText {...text} className={clsx(BODY, MARGINS, "pt-7 pb-9")} />
        </Paper>
      );
  }
}
