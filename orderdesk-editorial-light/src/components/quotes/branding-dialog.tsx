"use client";

import { useDeferredValue, useId, useMemo, useRef, useState } from "react";
import { Button, Dialog, Field, TextInput, toast } from "@/components/ui";
import { DEFAULT_BRAND } from "@/data/company";
import { contrast, isHexColor, READABLE } from "@/lib/export/color";
import { LogoError, readLogo } from "@/lib/export/logo";
import { quoteSheetHtml } from "@/lib/export/quote-html";
import { decimal } from "@/lib/format";
import { useDesk, useQuotes } from "@/lib/store";
import type { Brand, Quote } from "@/lib/types";
import { PaperSheet } from "./paper-sheet";

/** The company's name, color and logo on everything it prints. The preview is a real quote. */
export function BrandingDialog({
  open,
  onClose,
  quote,
}: {
  open: boolean;
  onClose: () => void;
  /** Shown in the preview. Defaults to the latest one. */
  quote?: Quote;
}) {
  const formId = useId();
  return (
    <Dialog
      open={open}
      onClose={onClose}
      width="lg"
      title="Branding"
      description="How your company looks on quotes, emails and reports."
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" form={formId} variant="primary">
            Save branding
          </Button>
        </>
      }
    >
      <BrandingForm id={formId} onClose={onClose} quote={quote} />
    </Dialog>
  );
}

function BrandingForm({ id, onClose, quote }: { id: string; onClose: () => void; quote?: Quote }) {
  const saved = useDesk((s) => s.brand);
  const [latest] = useQuotes();
  const sample = quote ?? latest;
  const [brand, setBrand] = useState(saved);
  const change = (next: Partial<Brand>) => setBrand((now) => ({ ...now, ...next }));
  const [street = "", city = ""] = brand.address;

  // Typing stays quick; the preview catches up when there is a moment.
  const shown = useDeferredValue(brand);
  const preview = useMemo(() => (sample ? quoteSheetHtml(sample, shown) : ""), [sample, shown]);

  function save() {
    const { setBrand: keep } = useDesk.getState();
    keep(brand);
    onClose();
    toast({
      title: "Branding saved",
      body: "Files you make from now on use it.",
      action: { label: "Undo", run: () => keep(saved) },
    });
  }

  const text = (label: string, value: string, set: (value: string) => void, maxLength = 60) => (
    <Field label={label}>
      {(field) => (
        <TextInput id={field} autoComplete="off" maxLength={maxLength} value={value} onChange={(e) => set(e.target.value)} />
      )}
    </Field>
  );

  return (
    <form
      id={id}
      className="grid items-start gap-x-8 gap-y-6 md:grid-cols-[300px_minmax(0,1fr)]"
      onSubmit={(event) => {
        event.preventDefault();
        const wrong = event.currentTarget.querySelector<HTMLElement>("[aria-invalid=true]");
        if (wrong) wrong.focus();
        else save();
      }}
    >
      <div className="flex flex-col gap-4">
        <Field label="Company name" error={brand.name.trim() ? undefined : "A quote needs a name on it."}>
          {(field, aria) => (
            <TextInput
              id={field}
              {...aria}
              autoComplete="off"
              maxLength={60}
              value={brand.name}
              onChange={(e) => change({ name: e.target.value })}
            />
          )}
        </Field>
        <LogoField logo={brand.logo} onChange={(logo) => change({ logo })} />
        <AccentField accent={brand.accent} onChange={(accent) => change({ accent })} />
        {text("Line under the name", brand.tagline, (tagline) => change({ tagline }), 80)}
        {text("Street", street, (line) => change({ address: [line, city] }))}
        {text("City, state and ZIP", city, (line) => change({ address: [street, line] }))}
        {text("Phone", brand.phone, (phone) => change({ phone }), 30)}
        {text("Email", brand.email, (email) => change({ email }), 80)}
      </div>

      <div className="min-w-0 md:sticky md:top-0">
        <div className="mb-2 flex items-center justify-between gap-4">
          <p className="text-small font-medium">Preview</p>
          <Button variant="quiet" size="sm" className="-mr-2.5" onClick={() => setBrand(DEFAULT_BRAND)}>
            Go back to the original
          </Button>
        </div>
        {/* A picture of the quote: nothing in it can be pressed. */}
        <div inert className="max-h-[480px] overflow-hidden rounded-control border border-line bg-desk p-4 max-sm:p-0">
          {sample ? (
            <PaperSheet html={preview} />
          ) : (
            <p className="p-4 text-body text-ink-2">The preview needs a quote. Approve one and come back.</p>
          )}
        </div>
      </div>
    </form>
  );
}

function AccentField({ accent, onChange }: { accent: string; onChange: (accent: string) => void }) {
  const known = isHexColor(accent);
  const ratio = contrast(accent, "#ffffff");
  return (
    <Field
      label="Color"
      error={known ? undefined : "Write it as # and six digits, such as #1f5f8b."}
      hint={
        ratio >= READABLE
          ? `Contrast on white is ${decimal(ratio)} to 1, easy to read.`
          : `Contrast on white is ${decimal(ratio)} to 1, too pale to read. Only the ruled lines print in it.`
      }
    >
      {(id, aria) => (
        <span className="flex gap-2">
          <input
            type="color"
            aria-label="Pick a color"
            value={known ? accent : DEFAULT_BRAND.accent}
            onChange={(e) => onChange(e.target.value)}
            className="h-9 w-12 shrink-0 cursor-pointer rounded-control border border-edge bg-paper p-1 touch:h-10"
          />
          <TextInput
            id={id}
            {...aria}
            maxLength={7}
            spellCheck={false}
            autoComplete="off"
            value={accent}
            onChange={(e) => onChange(e.target.value.trim())}
          />
        </span>
      )}
    </Field>
  );
}

function LogoField({ logo, onChange }: { logo: string | null; onChange: (logo: string | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<string | null>(null);

  async function take(file: File | undefined) {
    if (!file) return;
    try {
      onChange(await readLogo(file));
      setProblem(null);
    } catch (error) {
      setProblem(error instanceof LogoError ? error.message : "This picture could not be read. Try another file.");
    }
  }

  return (
    <div>
      <p className="mb-1.5 text-small font-medium">Logo</p>
      <input
        ref={input}
        type="file"
        aria-label="Logo file"
        accept="image/png,image/jpeg"
        className="hidden"
        onChange={(e) => {
          void take(e.target.files?.[0]);
          // The same file can be chosen again after it was removed.
          e.target.value = "";
        }}
      />
      <span className="flex flex-wrap items-center gap-2">
        <Button onClick={() => input.current?.click()}>{logo ? "Choose another" : "Choose a picture"}</Button>
        {logo ? (
          <Button
            variant="quiet"
            onClick={() => {
              onChange(null);
              setProblem(null);
            }}
          >
            Remove
          </Button>
        ) : null}
      </span>
      <p role="status" className={problem ? "mt-1.5 text-small text-stop" : "mt-1.5 text-small text-ink-2"}>
        {problem ?? (logo ? "It takes the place of the name at the top." : "PNG or JPEG. Without one, the name is printed large.")}
      </p>
    </div>
  );
}
