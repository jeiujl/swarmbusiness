"use client";

import { useId, useState } from "react";
import { Button, Dialog, Field, Radio, Textarea } from "@/components/ui";
import type { Ask } from "@/lib/asks";
import { percent, unitMoney } from "@/lib/format";

/** A no with a word of why, and a price to go on with, so the order does not come to a stop. */
export function DeclineDialog({
  ask,
  onClose,
  onDecline,
}: {
  ask: Ask;
  onClose: () => void;
  onDecline: (note: string | undefined, hold: number | undefined) => void;
}) {
  const { exception, line } = ask;
  const { floorPrice, floorPct, tierPrice, targetPct } = line.price!;
  const form = useId();
  const [note, setNote] = useState("");
  const [hold, setHold] = useState<number | null>(floorPrice);
  const [first] = exception.askedBy.split(" ");

  const prices = [
    { price: floorPrice, label: unitMoney(floorPrice), hint: `Our floor, ${percent(floorPct)} margin` },
    ...(tierPrice > floorPrice
      ? [{ price: tierPrice, label: unitMoney(tierPrice), hint: `Our price for this account, ${percent(targetPct)} margin` }]
      : []),
    { price: null, label: `Leave it to ${first}`, hint: "The line stays open until there is a price" },
  ];

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Decline ${unitMoney(exception.price)} for ${line.sku!.mpn}`}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" form={form} variant="primary">
            Decline
          </Button>
        </>
      }
    >
      <form
        id={form}
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          onDecline(note.trim() || undefined, hold ?? undefined);
        }}
      >
        <Field label={`Note to ${first}`} hint="It shows on the line. You can leave it empty.">
          {(id, aria) => (
            <Textarea
              id={id}
              {...aria}
              data-autofocus
              rows={2}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) event.currentTarget.form?.requestSubmit();
              }}
            />
          )}
        </Field>
        <fieldset>
          <legend className="text-small font-medium">Sell it at</legend>
          <div className="mt-2 flex flex-col gap-2.5">
            {prices.map((option) => (
              <Radio
                key={option.label}
                name={`${form}-hold`}
                checked={hold === option.price}
                onChange={() => setHold(option.price)}
                label={option.label}
                hint={option.hint}
              />
            ))}
          </div>
        </fieldset>
      </form>
    </Dialog>
  );
}
