"use client";

import clsx from "clsx";
import { ChevronRight } from "lucide-react";
import { useId, useState } from "react";
import { moneyWhole } from "@/lib/format";
import { calculate, rounded, type FieldId, type RoiInputs } from "@/lib/roi";
import { FIELDS, fieldValue, inside } from "@/lib/roi-fields";
import { booksCheck, priceView, workings, type Part, type Token } from "@/lib/roi-workings";
import { TOUR } from "@/lib/tour";
import { fieldDomId } from "./slider-field";

/** Takes the reader to the field behind a number, ready to be typed over. */
function goToField(id: FieldId) {
  const field = document.getElementById(fieldDomId(id)) as HTMLInputElement | null;
  field?.scrollIntoView({ block: "center" });
  field?.focus({ preventScroll: true });
  field?.select();
}

function Words({ tokens }: { tokens: Token[] }) {
  return tokens.map((token, i) =>
    typeof token === "string" ? (
      <span key={i}>{token}</span>
    ) : (
      <button
        key={i}
        type="button"
        aria-label={`${token.text}, change ${inside(FIELDS[token.field].label)}`}
        onClick={() => goToField(token.field)}
        className="rounded-tag font-medium text-ink underline decoration-edge decoration-dotted underline-offset-3 touch:-my-2 touch:py-2 hover:text-carbon hover:decoration-carbon"
      >
        {token.text}
      </button>
    ),
  );
}

/** One line of the statement. Opens to show how it was worked out. */
function PartRow({ part, open, onToggle }: { part: Part; open: boolean; onToggle: () => void }) {
  const id = useId();
  return (
    <div className="border-b border-line">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={onToggle}
          className="group flex w-full items-start gap-2 py-3 text-left"
        >
          <ChevronRight
            aria-hidden="true"
            className={clsx(
              "mt-0.5 size-4 shrink-0 text-ink-3 transition-transform duration-150 group-hover:text-ink",
              open && "rotate-90",
            )}
          />
          <span className="min-w-0 flex-1">
            <span className="block text-body font-medium">{part.title}</span>
            <span className="block text-small font-normal text-pretty text-ink-2">{part.claim}</span>
          </span>
          <span className="text-lead font-medium">{moneyWhole(part.value)}</span>
        </button>
      </h3>
      <dl id={id} hidden={!open} className="pb-4 pl-6">
        {part.steps.map(({ of, gives }, i) => (
          <div
            key={i}
            className="flex flex-wrap items-baseline justify-between gap-x-4 border-t border-line py-1.5 text-small"
          >
            <dt className="text-ink-2">
              <Words tokens={of} />
            </dt>
            <dd className={clsx("ml-auto text-right", i === part.steps.length - 1 && "font-medium")}>
              {gives}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** What the price does to the answer, or what price the answer would bear. */
function PriceLines({ inputs }: { inputs: RoiInputs }) {
  const price = priceView(inputs);
  return (
    <>
      {price.entered ? (
        <>
          <Line label={`OrderDesk, ${price.monthly} a month`} value={`−${price.yearly}`} />
          <Line label={price.pays ? "Left over" : "Short by"} value={price.net} strong />
        </>
      ) : null}
      <p className="pt-3 text-small text-pretty text-ink-2">{price.words}</p>
    </>
  );
}

function Line({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div
      className={clsx(
        "flex items-baseline justify-between gap-4 py-3 pl-6",
        // The rules a bookkeeper would draw: one above a total, two under it.
        strong ? "border-t border-ink font-semibold [border-bottom:3px_double_var(--color-ink)]" : "",
      )}
    >
      <span className="text-body">{label}</span>
      <span className={clsx("whitespace-nowrap", strong ? "text-heading" : "text-lead")}>{value}</span>
    </div>
  );
}

/**
 * The answer, set out as a small financial statement: one figure, the three
 * lines it is made of, and what each was worked out from.
 */
export function Statement({
  inputs,
  company,
  ready,
}: {
  inputs: RoiInputs;
  /** The reader's, once they have entered it. */
  company: string;
  ready: boolean;
}) {
  const [openId, setOpenId] = useState<string | null>("hours");
  const shown = rounded(calculate(inputs));
  const requests = `${fieldValue("requestsPerDay", inputs.requestsPerDay)} requests a day`;
  return (
    <section
      aria-label="What a year is worth"
      data-tour={TOUR.roiResult}
      aria-busy={!ready}
      className={clsx("min-w-0", !ready && "invisible")}
    >
      <h2>
        <span className="block text-display font-semibold tracking-[-0.02em] proportional-nums">
          {moneyWhole(shown.total)} a year
        </span>
        <span className="mt-1.5 block max-w-[46ch] text-lead font-normal text-pretty text-ink-2">
          is what OrderDesk would be worth to{" "}
          {company.trim() ? `${company.trim()} at ${requests}` : `a house quoting ${requests}`}, if your numbers
          are right{inputs.cautious ? " and only half of the last two parts come true" : ""}.
        </span>
      </h2>
      <div className="mt-6 border-t border-ink">
        {workings(inputs).map((part) => (
          <PartRow
            key={part.id}
            part={part}
            open={openId === part.id}
            onToggle={() => setOpenId(openId === part.id ? null : part.id)}
          />
        ))}
        <Line label="Worth a year" value={moneyWhole(shown.total)} strong={!inputs.monthlyPrice} />
        <PriceLines inputs={inputs} />
      </div>
      <p className="mt-6 border-l-2 border-line-2 pl-4 text-small text-pretty text-ink-2">
        <span className="font-medium text-ink">Check it against your books.</span> {booksCheck(inputs)}
      </p>
    </section>
  );
}
