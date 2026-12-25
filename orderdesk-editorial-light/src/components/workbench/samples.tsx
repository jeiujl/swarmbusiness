import clsx from "clsx";
import Link from "next/link";
import { RFQS } from "@/data/rfqs";
import { TOUR } from "@/lib/tour";
import type { Rfq } from "@/lib/types";
import { lookOf, sheetOf, TONER, type Look } from "./sheet";

const SAMPLES = RFQS.filter((rfq) => rfq.sample).sort((a, b) => a.sample!.order - b.sample!.order);

const PAPER = "rounded-sheet border border-line-2 bg-paper px-3 pt-2.5 font-serif";

const STOCK: Record<Look, string> = {
  email: clsx(PAPER, "whitespace-pre-line"),
  plain: clsx(PAPER, "whitespace-pre-line"),
  form: clsx(PAPER, "whitespace-pre"),
  message: "flex flex-col items-start gap-1.5 font-serif",
  scan: clsx("relative -rotate-1 rounded-sheet bg-line px-3 pt-2.5 font-typed font-bold whitespace-pre", TONER),
};

const HOW: Record<Look, string> = {
  email: "by email",
  plain: "by email",
  form: "PDF by email",
  message: "by text message",
  scan: "scan by email",
};

/** The top of the document as it came, enough to know it by. The rest of it runs out of sight. */
function Scrap({ rfq, look }: { rfq: Rfq; look: Look }) {
  const top = rfq.body.split("\n").filter((line) => line.trim() !== "").slice(0, 7);
  return (
    <div
      aria-hidden="true"
      className={clsx(
        "order-first h-25 overflow-hidden mask-[linear-gradient(#000_55%,transparent)] text-micro text-ink-2",
        STOCK[look],
      )}
    >
      {look === "message"
        ? top.map((said) => (
            <span key={said} className="rounded-panel rounded-tl-sheet border border-line-2 bg-paper px-2.5 py-1">
              {said}
            </span>
          ))
        : top.join("\n")}
    </div>
  );
}

/** Five requests that ship with the desk, for when there is none at hand. */
export function Samples({ className }: { className?: string }) {
  return (
    <section aria-labelledby="samples" className={className}>
      <h2 id="samples" className="text-body font-medium">
        None at hand? Open one of these.
      </h2>
      <ul data-tour={TOUR.samples} className="mt-4 grid gap-5 md:max-xl:grid-cols-2 md:max-xl:gap-x-8">
        {SAMPLES.map((rfq) => {
          const look = lookOf(sheetOf(rfq));
          return (
            <li key={rfq.id}>
              <Link
                href={`/rfq/${rfq.id}`}
                className="group grid grid-cols-[8.5rem_minmax(0,1fr)] gap-x-4 rounded-tag sm:max-md:grid-cols-[12rem_minmax(0,1fr)] xl:grid-cols-[12rem_minmax(0,1fr)] xl:gap-x-5"
              >
                <div className="min-w-0">
                  <p className="text-body font-medium text-pretty group-hover:underline group-hover:underline-offset-2">
                    {rfq.sample!.title}
                  </p>
                  <p className="mt-0.5 text-small text-ink-3">
                    {rfq.from.name}, {HOW[look]}
                  </p>
                  <p className="mt-1.5 text-small text-pretty text-ink-2">{rfq.sample!.shows}</p>
                </div>
                <Scrap rfq={rfq} look={look} />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
