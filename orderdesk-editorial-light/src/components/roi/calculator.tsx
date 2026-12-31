"use client";

import { Link2, RotateCcw } from "lucide-react";
import { useRef } from "react";
import { Button, Field, NumberInput, Notice, Panel, Segmented, Switch, toast } from "@/components/ui";
import { appLink, linkCopied } from "@/lib/app-link";
import { copyText } from "@/lib/download";
import { moneyWhole } from "@/lib/format";
import { calculate, rounded, type FieldId } from "@/lib/roi";
import { FIELD_GROUPS, MAX_PRICE, perRequest, toParams, type FieldGroup } from "@/lib/roi-fields";
import { startOf, STARTS } from "@/lib/roi-sources";
import { TOUR } from "@/lib/tour";
import {
  chooseStart,
  clearInput,
  dropping,
  editInputs,
  keepLink,
  resetCalculator,
  undoLink,
  type Roi,
} from "./roi-state";
import { SCROLL_ROW } from "./section";
import { SliderField } from "./slider-field";

/** The address of this page with every number in it. */
export const linkTo = ({ inputs, company }: Pick<Roi, "inputs" | "company">) =>
  appLink(`/roi?${toParams(inputs, company)}`);

export async function copyLink(roi: Roi) {
  const link = linkTo(roi);
  if (await copyText(link.href)) {
    toast(linkCopied(link, "It opens this page with your numbers filled in."));
    return;
  }
  // The browser said no, but it can still be copied by hand.
  window.history.replaceState(null, "", new URL(link.href).search);
  toast({
    tone: "check",
    title: "Copy the address instead",
    body: "Your browser did not allow copying. The address bar now has the link.",
  });
}

/** Numbers somebody typed are offered back, whatever took their place, an earlier undo included. */
function orUndo(title: string, change: () => void) {
  const undo = dropping(change);
  if (!undo) return;
  toast({
    tone: "neutral",
    title,
    action: { label: "Undo", run: () => orUndo("Your earlier numbers replaced these", undo) },
  });
}

function FieldSet({ group, roi }: { group: FieldGroup; roi: Roi }) {
  const { label, fields } = FIELD_GROUPS.find(({ id }) => id === group)!;
  return (
    <fieldset className="min-w-0">
      <legend className="pb-3 text-body font-semibold">{label}</legend>
      <div className="flex flex-col gap-5">
        {fields.map((id: FieldId) => (
          <SliderField
            key={id}
            id={id}
            value={roi.inputs[id]}
            source={roi.defaults.sources[id]}
            hint={id === "minutesPerLine" ? perRequest(roi.inputs) : undefined}
            edited={roi.isEdited(id)}
            onChange={(value) => editInputs({ [id]: value })}
            onReset={() => clearInput(id)}
          />
        ))}
      </div>
    </fieldset>
  );
}

function Price({ roi }: { roi: Roi }) {
  return (
    <fieldset className="min-w-0">
      <legend className="pb-3 text-body font-semibold">The price</legend>
      <Field
        label="OrderDesk a month"
        hint="Blank until you have a price. Enter the one on your proposal and the payback appears."
      >
        {(id, aria) => (
          <NumberInput
            id={id}
            {...aria}
            data-roi-price
            before="$"
            placeholder="Not entered"
            min={0}
            max={MAX_PRICE}
            step={50}
            value={roi.inputs.monthlyPrice}
            onChange={(monthlyPrice) => editInputs({ monthlyPrice: monthlyPrice || null })}
          />
        )}
      </Field>
    </fieldset>
  );
}

export function Calculator({ roi }: { roi: Roi }) {
  const { inputs, start, before, changed } = roi;
  const total = moneyWhole(rounded(calculate(inputs)).total);
  const heading = useRef<HTMLHeadingElement>(null);
  const startOver = () => {
    orUndo("Your numbers are cleared", resetCalculator);
    // The button is about to be out of use, and the keyboard should not be left on it.
    heading.current?.focus();
  };
  return (
    <Panel className="min-w-0">
      <div data-tour={TOUR.roiInputs} className="@container">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-line px-5 py-4">
          <h2 ref={heading} tabIndex={-1} className="text-heading font-semibold outline-none">
            Your numbers
          </h2>
          <div className="flex items-center gap-1">
            <Button variant="quiet" size="sm" icon={<Link2 className="size-3.5" />} onClick={() => copyLink(roi)}>
              Copy link
            </Button>
            <Button
              variant="quiet"
              size="sm"
              icon={<RotateCcw className="size-3.5" />}
              disabled={!changed && !inputs.monthlyPrice && !inputs.cautious}
              onClick={startOver}
            >
              Start over
            </Button>
          </div>
        </div>
        {before ? (
          <Notice
            title={roi.company ? `These numbers came with the link for ${roi.company}` : "These numbers came with the link"}
            className="mx-5 mt-4"
            action={
              <>
                <Button size="sm" onClick={undoLink}>
                  Put mine back
                </Button>
                <Button size="sm" variant="quiet" onClick={keepLink}>
                  Keep these
                </Button>
              </>
            }
          >
            Your own are set aside, not lost.
          </Notice>
        ) : null}
        <p className="sticky top-0 z-10 flex items-baseline justify-between gap-4 border-b border-line bg-paper px-5 py-2.5 text-small text-ink-2 lg:hidden">
          Worth a year
          <span className="text-lead font-semibold text-ink">{total}</span>
        </p>
        <div className="flex flex-col gap-4 border-b border-line px-5 py-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className={SCROLL_ROW}>
              <Segmented
                label="Start from"
                value={start}
                options={STARTS.map(({ id, label }) => ({ value: id, label }))}
                onChange={(id) => orUndo("Our numbers replaced yours", () => chooseStart(id))}
              />
            </div>
            <p className="min-w-52 flex-1 text-small text-pretty text-ink-2">{startOf(start).about}</p>
          </div>
          <Switch
            label="Be cautious"
            hint="Counts half of what depends on your customers: quotes won first, and margin kept."
            checked={inputs.cautious}
            onChange={(cautious) => editInputs({ cautious })}
          />
        </div>
        <div className="grid gap-x-9 gap-y-8 px-5 py-5 @lg:grid-cols-2">
          <div className="flex flex-col gap-8">
            <FieldSet group="volume" roi={roi} />
            <FieldSet group="orders" roi={roi} />
          </div>
          <div className="flex flex-col gap-8">
            <FieldSet group="time" roi={roi} />
            <FieldSet group="margin" roi={roi} />
            <Price roi={roi} />
          </div>
        </div>
      </div>
    </Panel>
  );
}

