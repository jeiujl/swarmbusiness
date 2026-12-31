"use client";

import { Copy } from "lucide-react";
import { useRef, useState } from "react";
import {
  announce,
  Button,
  Dialog,
  Fact,
  Facts,
  Field,
  NumberInput,
  Select,
  Stepper,
  Textarea,
  TextInput,
  useThrowAway,
} from "@/components/ui";
import { closeDialog } from "@/components/workbench/bench";
import { copyText } from "@/components/workbench/copy";
import { CATEGORIES, TIER_LABEL } from "@/data/categories";
import { longDate, money, percent, plural, quantity, unitMoney } from "@/lib/format";
import { allOnFile, leftToManager, needsOwnUnit, withoutCost, type OnFile } from "@/lib/on-file";
import { useDesk, useMe, type OpenOrder } from "@/lib/store";
import type { Brand, CategoryId, SourcedItem, Uom } from "@/lib/types";
import { PRICE_FIELD } from "./fields";
import { asWritten, whatIf, type LineView } from "./line-view";

const UNITS: Record<Uom, string> = {
  EA: "Each",
  FT: "Foot",
  RL: "Roll",
  BX: "Box",
  PK: "Pack",
  CS: "Case",
  CYL: "Cylinder",
  BG: "Bag",
  PR: "Pair",
  LB: "Pound",
};

/** A message a vendor can answer without a second one. */
function inquiry({ read, line }: LineView, { result }: OpenOrder, brand: Brand, from: string): string {
  const needBy = result.header.needBy?.value;
  return [
    "Hello,",
    "",
    "Can you quote this for us?",
    "",
    `Quantity: ${quantity(line.qty)}`,
    `Item, in our customer's words: ${asWritten(read)}`,
    `Deliver to: ${brand.name}, ${brand.address.join(", ")}`,
    ...(needBy ? [`Needed by: ${longDate(needBy)}`] : []),
    "",
    "Please send the full part number, the maker, your unit cost and the lead time. If you would supply something else for this, tell us what is different about it.",
    "",
    "Thank you,",
    from,
    `${brand.name}, ${brand.phone}`,
  ].join("\n");
}

type Draft = Partial<Omit<SourcedItem, "category" | "uom">> & { category: CategoryId | ""; uom: Uom };

const EMPTY: Draft = { category: "", uom: "EA" };

/** The draft as an item, once everything a quote needs is there. */
function complete(draft: Draft): SourcedItem | null {
  const { mpn, brand, description, vendor, category, uom, cost, leadDays } = draft;
  if (!mpn?.trim() || !brand?.trim() || !description?.trim() || !vendor?.trim()) return null;
  if (!category || !cost || leadDays == null) return null;
  return {
    mpn: mpn.trim(),
    brand: brand.trim(),
    // Written the way the rest of the catalog is, so it prints like it.
    description: description.trim().toUpperCase(),
    vendor: vendor.trim(),
    category,
    uom,
    cost,
    leadDays,
  };
}

/** What our own file says about the part, where that has a say in the price. */
function fromOurFile([found]: OnFile[], { cost, uom }: SourcedItem): string | null {
  if (!found || found.cost === null || found.cost <= cost) return null;
  const { brand, mpn } = found.item;
  return `Our file has ${brand} ${mpn} at ${unitMoney(found.cost)} by ${uom}. The price rests on that.`;
}

const STEPS = ["Ask a vendor", "Enter the answer"];

function AnswerForm({ draft, onChange }: { draft: Draft; onChange: (change: Partial<Draft>) => void }) {
  const words = (key: "mpn" | "brand" | "description" | "vendor", label: string, className?: string) => (
    <Field label={label} className={className}>
      {(id) => (
        <TextInput
          id={id}
          autoComplete="off"
          data-autofocus={key === "mpn" || undefined}
          value={draft[key] ?? ""}
          onChange={(event) => onChange({ [key]: event.target.value })}
        />
      )}
    </Field>
  );
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-4 max-sm:grid-cols-1">
      {words("mpn", "Part number")}
      {words("brand", "Maker")}
      {words("description", "Description", "col-span-full")}
      {words("vendor", "Vendor")}
      <Field label="Category">
        {(id) => (
          <Select
            id={id}
            value={draft.category}
            onChange={(event) => onChange({ category: event.target.value as CategoryId })}
          >
            <option value="" disabled>
              Sets the margin rule
            </option>
            {CATEGORIES.map((category) => (
              <option key={category.id} value={category.id}>
                {category.label}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <div className="grid grid-cols-[1fr_7.5rem] gap-2">
        <Field label="Our cost">
          {(id) => (
            <NumberInput
              id={id}
              value={draft.cost ?? null}
              onChange={(cost) => onChange({ cost: cost ?? undefined })}
              {...PRICE_FIELD}
            />
          )}
        </Field>
        <Field label="Per">
          {(id) => (
            <Select id={id} value={draft.uom} onChange={(event) => onChange({ uom: event.target.value as Uom })}>
              {Object.entries(UNITS).map(([uom, label]) => (
                <option key={uom} value={uom}>
                  {label}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      <Field label="Lead time">
        {(id) => (
          <NumberInput
            id={id}
            value={draft.leadDays ?? null}
            onChange={(leadDays) => onChange({ leadDays: leadDays ?? undefined })}
            min={0}
            max={365}
            after="days"
          />
        )}
      </Field>
    </div>
  );
}

/** Buys in something we do not carry: the question to a vendor, then the answer, priced like anything else. */
export function SourceDialog({ view, order }: { view: LineView; order: OpenOrder }) {
  const { docId, line, n, ctx } = view;
  const me = useMe();
  const brand = useDesk((s) => s.brand);
  const [step, setStep] = useState(0);
  const [first] = useState(() => inquiry(view, order, brand, me.name));
  const [message, setMessage] = useState(first);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const body = useRef<HTMLDivElement>(null);

  const item = complete(draft);
  const known = item ? allOnFile(ctx.book, item) : [];
  const unpriced = withoutCost(known);
  // The server refuses it as well, unless a manager says that the cost is right.
  const refused = unpriced !== null && me.role !== "manager";
  const sold = item && !refused ? whatIf(view, { sourced: item }) : null;
  const note = unpriced
    ? `${refused ? leftToManager(unpriced) : needsOwnUnit(unpriced)}.`
    : item && fromOurFile(known, item);

  const add = () => {
    if (!item || refused) return;
    useDesk.getState().decide(docId, line.id, { sourced: item });
    announce(`${item.mpn} added to line ${n}`);
    closeDialog();
  };

  const leaving = useThrowAway({
    changed: message !== first || draft !== EMPTY,
    what: "what you wrote",
    away: "Throw it away",
    onThrowAway: closeDialog,
    onKeep: () => body.current!.querySelector<HTMLElement>("textarea, [data-autofocus]")!.focus(),
  });

  return (
    <Dialog
      open
      onClose={closeDialog}
      onLeave={leaving.onLeave}
      width="md"
      title={`Find a source for line ${n}`}
      description={`"${asWritten(view.read)}" is not in our catalog.`}
      footer={leaving.footer(
        step === 0 ? (
          <>
            <Button icon={<Copy className="size-4" />} onClick={() => copyText(message)}>
              Copy the message
            </Button>
            <Button variant="primary" onClick={() => setStep(1)}>
              Enter the answer
            </Button>
          </>
        ) : (
          <>
            <Button onClick={() => setStep(0)}>Back</Button>
            <Button variant="primary" disabled={!item || refused} onClick={add}>
              Add to the order
            </Button>
          </>
        ),
      )}
    >
      <Stepper label="Finding a source" steps={STEPS} current={step} onGo={setStep} />
      <div key={step} ref={body} className="mt-5" onInput={leaving.forget}>
        {step === 0 ? (
          <Field label="Message to a vendor" hint="Send it from your own mail. Nothing leaves OrderDesk from here.">
            {(id, aria) => (
              <Textarea
                id={id}
                {...aria}
                rows={14}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
              />
            )}
          </Field>
        ) : (
          <>
            <AnswerForm draft={draft} onChange={(change) => setDraft({ ...draft, ...change })} />
            <div className="mt-5 border-t border-line pt-3" aria-live="polite">
              {sold ? (
                <Facts layout="list">
                  <Fact label={`Sells at, ${TIER_LABEL[ctx.tier].toLowerCase()} pricing`}>
                    {unitMoney(sold.unitPrice)}, {percent(sold.marginPct)} margin
                  </Fact>
                  <Fact label={`Line total for ${quantity(line.qty)}`}>{money(sold.extended)}</Fact>
                  <Fact label="Printed as">Special order, {plural(item!.leadDays, "day")}</Fact>
                </Facts>
              ) : item ? null : (
                <p className="text-ink-2">Fill in the vendor&apos;s answer to see what it sells for.</p>
              )}
              {note ? <p className={sold ? "mt-3 text-ink-2" : undefined}>{note}</p> : null}
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}
