"use client";

import { Link2 } from "lucide-react";
import { type FormEvent, useId, useState } from "react";
import { MessageBubble } from "@/components/messages";
import {
  Button,
  Dialog,
  DialogContent,
  Field,
  Input,
  Segmented,
  Switch,
  toast,
} from "@/components/ui";
import { VERTICALS, VERTICAL_LIST } from "@/lib/data";
import { fill, tokensFor } from "@/lib/fill";
import { usePresentation } from "@/lib/present";
import { MAX_VALUE_LENGTH, cleanValue } from "@/lib/present/links";
import { useSim } from "@/lib/sim";
import { usePulse, useUi } from "@/lib/store";
import type { Prospect } from "@/lib/types";
import { COPY_BLOCKED, copyLink } from "./copy-link";

const setOpen = (open: boolean) => useUi.getState().setPersonalizeOpen(open);

/** Puts the prospect's name on every screen, text and script before the call. */
export function PersonalizeDialog() {
  const open = useUi((state) => state.personalizeOpen);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {open && <Panel />}
    </Dialog>
  );
}

function clean(draft: Prospect): Prospect {
  return {
    business: cleanValue(draft.business),
    contact: cleanValue(draft.contact),
    city: cleanValue(draft.city),
    callerName: cleanValue(draft.callerName),
    callerCompany: cleanValue(draft.callerCompany),
  };
}

const INDUSTRIES = VERTICAL_LIST.map(({ id, shortLabel }) => ({ value: id, label: shortLabel }));

function Panel() {
  const [draft, setDraft] = useState(() => usePulse.getState().prospect);
  const [verticalId, setVerticalId] = useState(() => usePulse.getState().verticalId);
  const [startsFresh, setStartsFresh] = useState(true);
  const [copied, setCopied] = useState("");
  const formId = useId();
  const vertical = VERTICALS[verticalId];
  const prospect = clean(draft);
  const hasProspect = [draft.business, draft.contact, draft.city].some(Boolean);

  /** A link copied before a change is out of date, so it is no longer called copied. */
  const change = (patch: Partial<Prospect>) => {
    setDraft({ ...draft, ...patch });
    setCopied("");
  };
  const copy = async () => {
    const { isCopied, advice } = await copyLink(verticalId, prospect);
    setCopied(`${isCopied ? "Copied" : COPY_BLOCKED}. ${advice}`);
  };
  const save = () => {
    const pulse = usePulse.getState();
    pulse.setVertical(verticalId);
    pulse.setProspect(prospect);
    if (startsFresh) {
      pulse.resetVertical(verticalId);
      useSim.getState().reset();
    }
    setOpen(false);
  };
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    save();
    toast({ title: prospect.business ? `Saved for ${prospect.business}` : "Saved" });
  };
  const input = (field: keyof Prospect) => ({
    value: draft[field],
    maxLength: MAX_VALUE_LENGTH,
    autoComplete: "off",
    onChange: (event: { target: { value: string } }) => change({ [field]: event.target.value }),
  });

  return (
    <DialogContent
      title="Personalize for this call"
      description="Puts their name on every screen, text and script. Blanks keep the sample business."
      className="md:top-[8vh] md:max-h-[84vh] md:w-[min(50rem,calc(100vw-2rem))]"
      footer={
        <>
          <Button variant="ghost" icon={Link2} onClick={() => void copy()}>
            Copy link
          </Button>
          {/* Not a toast: that would cover the buttons beside it. */}
          <p
            role="status"
            className="min-w-0 flex-1 text-xs text-pretty wrap-anywhere text-ink-2 select-text max-md:not-empty:order-first max-md:not-empty:basis-full"
          >
            {copied}
          </p>
          <Button type="submit" form={formId} data-testid="personalize-save">
            Save
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              save();
              usePresentation.getState().start();
            }}
          >
            Save and present
          </Button>
        </>
      }
    >
      <form
        id={formId}
        onSubmit={onSubmit}
        className="grid gap-x-6 gap-y-5 md:grid-cols-[minmax(0,1fr)_18rem]"
      >
        <fieldset className="grid grid-cols-2 gap-3">
          <legend className="sr-only">Who you are calling</legend>
          <div className="col-span-2 flex items-center justify-between">
            <span aria-hidden className="text-base font-medium">
              Who you are calling
            </span>
            {hasProspect && (
              <Button
                variant="ghost"
                size="sm"
                className="-my-1"
                onClick={() => change({ business: "", contact: "", city: "" })}
              >
                Clear
              </Button>
            )}
          </div>
          <Field label="Business" className="col-span-2">
            {(field) => <Input {...field} {...input("business")} />}
          </Field>
          <Field label="Contact">{(field) => <Input {...field} {...input("contact")} />}</Field>
          <Field label="City">{(field) => <Input {...field} {...input("city")} />}</Field>
          <div className="col-span-2 grid gap-1.5">
            <span aria-hidden className="text-sm font-medium">
              Industry
            </span>
            <Segmented
              label="Industry"
              value={verticalId}
              onValueChange={(id) => {
                setVerticalId(id);
                setCopied("");
              }}
              options={INDUSTRIES}
              className="w-full max-md:flex-wrap max-md:*:basis-[30%]"
            />
          </div>
        </fieldset>
        <figure className="grid gap-2 self-start md:col-start-2 md:row-span-3">
          <figcaption className="text-sm font-medium">The text a missed caller gets</figcaption>
          <div className="flex flex-col rounded-lg border p-3">
            <MessageBubble author="ai" className="wrap-anywhere">
              {fill(vertical.scripts.ai.missedCall, tokensFor(vertical, prospect))}
            </MessageBubble>
          </div>
        </figure>
        <fieldset className="grid grid-cols-2 gap-3">
          <legend className="mb-3 text-base font-medium">You</legend>
          <Field label="Your name">
            {(field) => <Input {...field} {...input("callerName")} />}
          </Field>
          <Field label="Your company">
            {(field) => <Input {...field} {...input("callerCompany")} />}
          </Field>
          <p className="col-span-2 text-xs text-ink-3">Kept for your next call.</p>
        </fieldset>
        <Switch
          label="Start with fresh sample data"
          checked={startsFresh}
          onCheckedChange={setStartsFresh}
        />
      </form>
    </DialogContent>
  );
}
