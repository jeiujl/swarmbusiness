import clsx from "clsx";
import Link from "next/link";
import { RFQS } from "@/data/rfqs";
import { TOUR } from "@/lib/tour";
import type { Rfq } from "@/lib/types";
import { lookOf, sheetOf, TONER, type Look } from "./sheet";

const SAMPLES = RFQS.filter((rfq) => rfq.sample).sort((a, b) => a.sample!.order - b.sample!.order);

const PAPER = "rounded-sheet border border-line bg-paper px-3 pt-2.5 font-serif";

const STOCK: Record<Look, string> = {
  email: PAPER,
  plain: PAPER,
  form: clsx(PAPER, "whitespace-pre"),
  message: "h-auto max-h-24 self-start rounded-panel rounded-tl-sheet border border-line bg-paper px-3 py-2 font-serif",
  scan: clsx("relative -rotate-1 rounded-sheet bg-line/70 px-3 pt-2.5 font-typed font-bold whitespace-pre", TONER),
};

const HOW: Record<Look, string> = {
  email: "by email",
  plain: "by email",
  form: "PDF by email",
  message: "by text message",
  scan: "scan by email",
};

/** The top of the document as it came, enough to know it by. */
function Scrap({ rfq, look }: { rfq: Rfq; look: Look }) {
  const top = rfq.body.split("\n").filter((line) => line.trim() !== "").slice(0, 6).join("\n");
  return (
    <div
      aria-hidden="true"
      className={clsx("order-first h-24 overflow-hidden text-micro whitespace-pre-line text-ink-2", STOCK[look])}
    >
      {top}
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
                className="group grid grid-cols-[minmax(0,12rem)_minmax(0,1fr)] gap-x-5 rounded-tag max-sm:grid-cols-[minmax(0,8rem)_minmax(0,1fr)] max-sm:gap-x-4"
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
