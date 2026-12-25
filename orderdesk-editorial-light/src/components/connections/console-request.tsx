"use client";

import clsx from "clsx";
import { FileText, RotateCcw } from "lucide-react";
import { Fragment, useEffect, useRef, type FormEvent, type ReactNode } from "react";
import type { ApiCall, Body, Param } from "@/components/connections/calls";
import { CopyButton } from "@/components/connections/code";
import {
  asksForWhom,
  changeDraft,
  draftFor,
  personFor,
  prepared,
  resetDraft,
  send,
  useConsole,
} from "@/components/connections/console-state";
import {
  addressOf,
  asCurl,
  bodyOf,
  comesFrom,
  NO_FLAWS,
  takesFile,
  textOf,
  UNTOUCHED,
  valueOf,
  type Draft,
} from "@/components/connections/request";
import { Button, Field, KeyHint, Segmented, Select, Textarea, TextInput, toast } from "@/components/ui";
import { useServerLink } from "@/lib/api-client";

/** The left half of the console: one call, filled in and ready to change. */

const BODY_NAME: Record<string, string> = {
  "application/json": "JSON",
  "text/csv": "Price file",
  "multipart/form-data": "File",
};

function ParamField({ call, param, draft }: { call: ApiCall; param: Param; draft: Draft }) {
  const known = useConsole((s) => s.known);
  const error = useConsole((s) => s.flaws[call.id]?.params[param.name]);
  const value = valueOf(call, param, draft, known);
  const change = (next: string) => changeDraft(call.id, { params: { ...draft.params, [param.name]: next } });
  const missing = param.required && !value ? comesFrom(param.name) : undefined;

  return (
    <Field label={param.name} error={error} hint={missing ?? (param.about || undefined)}>
      {(id, aria) =>
        param.options.length > 0 ? (
          <Select id={id} {...aria} value={value} onChange={(event) => change(event.target.value)}>
            {param.required ? null : (
              <option value="">{param.fallback ? `Left out (${param.fallback})` : "Left out"}</option>
            )}
            {param.options.map((option) => (
              <option key={option}>{option}</option>
            ))}
          </Select>
        ) : (
          <TextInput
            id={id}
            {...aria}
            value={value}
            placeholder={param.fallback}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => change(event.target.value)}
          />
        )
      }
    </Field>
  );
}

/** A file from the demo, for whoever has none at hand. */
const SAMPLE: Record<string, string> = {
  createDocument: "BOM_1162_revC.pdf",
  transcribe: "SCAN_3264.pdf",
};

function FileChoice({ call, draft }: { call: ApiCall; draft: Draft }) {
  const picker = useRef<HTMLInputElement>(null);
  const error = useConsole((s) => s.flaws[call.id]?.body);
  const sample = SAMPLE[call.id];

  const chooseSample = async () => {
    const response = await fetch(`/rfqs/${sample}`).catch(() => null);
    if (!response?.ok) return toast({ title: "The sample could not be loaded", tone: "check" });
    const file = await response.blob();
    changeDraft(call.id, { file: new File([file], sample, { type: "application/pdf" }) });
  };

  return (
    <Field label="File" error={error} hint="PDF, email, spreadsheet, Word, text or a picture, up to 20 MB">
      {(id, aria) => (
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={picker}
            id={id}
            {...aria}
            type="file"
            className="sr-only"
            tabIndex={-1}
            onChange={(event) => changeDraft(call.id, { file: event.target.files?.[0] ?? null })}
          />
          <Button onClick={() => picker.current?.click()}>Choose a file</Button>
          {sample ? <Button onClick={() => void chooseSample()}>Use a sample PDF</Button> : null}
          {draft.file ? (
            <span className="flex min-w-0 items-center gap-1.5 text-body">
              <FileText aria-hidden="true" className="size-4 shrink-0 text-ink-3" />
              <span className="truncate">{draft.file.name}</span>
            </span>
          ) : null}
        </div>
      )}
    </Field>
  );
}

function BodyFields({ call, body, draft }: { call: ApiCall; body: Body; draft: Draft }) {
  const error = useConsole((s) => s.flaws[call.id]?.body);
  return (
    <div className="flex min-h-64 flex-1 flex-col gap-4">
      {call.bodies.length > 1 ? (
        <Segmented
          label="What is sent"
          className="self-start"
          options={call.bodies.map(({ type }) => ({ value: type, label: BODY_NAME[type] }))}
          value={body.type}
          onChange={(bodyType) => changeDraft(call.id, { bodyType })}
        />
      ) : null}
      {takesFile(body) ? (
        <FileChoice call={call} draft={draft} />
      ) : (
        <Field label={body.type === "text/csv" ? "Price file" : "Body"} error={error} className="flex-1">
          {(id, aria) => (
            <Textarea
              id={id}
              {...aria}
              value={textOf(body, draft)}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              className="min-h-48 flex-1 resize-none font-mono text-small! leading-5.5"
              onChange={(event) =>
                changeDraft(call.id, { texts: { ...draft.texts, [body.type]: event.target.value } })
              }
            />
          )}
        </Field>
      )}
    </div>
  );
}

/** For whom the call is made, when the key could be anybody's. */
function OnBehalfOf({ call, draft }: { call: ApiCall; draft: Draft }) {
  const access = useServerLink((link) => link.status?.access);
  if (!access || access.person || !asksForWhom(call)) return null;
  return (
    <Field label="On behalf of">
      {(id) => (
        <Select
          id={id}
          value={personFor(call, draft) ?? ""}
          onChange={(event) => changeDraft(call.id, { personId: event.target.value })}
        >
          <option value="">Nobody by name</option>
          {access.people.map(({ id: personId, name, title }) => (
            <option key={personId} value={personId}>
              {name}, {title.toLowerCase()}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
}

/** The path with the ids filled in, so the address is the one that will be called. */
function Address({ call, draft }: { call: ApiCall; draft: Draft }) {
  const known = useConsole((s) => s.known);
  return (
    <p className="font-mono text-small break-all">
      <span className="font-medium">{call.method}</span>{" "}
      <span className="text-ink-2">{decodeURIComponent(addressOf(call, draft, known).replaceAll("+", " "))}</span>
    </p>
  );
}

/** Sends it, or takes whoever is typing to the first thing that has to be put right. */
export async function sendFromDesk(call: ApiCall): Promise<void> {
  const well = await send(call);
  const { params, body } = useConsole.getState().flaws[call.id] ?? NO_FLAWS;
  if (well || (!body && Object.keys(params).length === 0)) return;
  requestAnimationFrame(() => document.querySelector<HTMLElement>("#try form [aria-invalid=true]")?.focus());
}

export function RequestPane({
  call,
  picker,
  className,
}: {
  call: ApiCall;
  /** The way to another call. */
  picker: ReactNode;
  className?: string;
}) {
  const draft = useConsole((s) => draftFor(s.drafts, call.id));
  const running = useConsole((s) => s.running !== null || s.walking);
  const body = bodyOf(call, draft);
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scroller.current!.scrollTop = 0;
  }, [call.id]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void sendFromDesk(call);
  };

  const curl = () =>
    asCurl(prepared(call).outgoing, {
      origin: window.location.origin,
      withKey: call.access !== "open",
      savesFile: call.file,
    });

  return (
    <form onSubmit={submit} noValidate className={clsx("flex min-h-0 flex-col", className)}>
      <div ref={scroller} className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-5">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <h3 key={call.id} className="min-w-0 flex-1 basis-48 text-lead font-medium">
            {call.summary}
          </h3>
          {picker}
        </div>
        {/* New for each call, but not the button above: the keyboard goes back to it. */}
        <Fragment key={call.id}>
          <div className="-mt-3 flex flex-col gap-2">
            <Address call={call} draft={draft} />
            {call.about ? <p className="text-small text-pretty text-ink-2">{call.about}</p> : null}
          </div>
          {call.params.length > 0 ? (
            <div className="grid gap-4 @md:grid-cols-2">
              {call.params.map((param) => (
                <ParamField key={param.name} call={call} param={param} draft={draft} />
              ))}
            </div>
          ) : null}
          <OnBehalfOf call={call} draft={draft} />
          {body ? <BodyFields call={call} body={body} draft={draft} /> : null}
        </Fragment>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-line px-5 py-3">
        <Button type="submit" variant="primary" busy={running}>
          Send
          <KeyHint keys="mod+enter" onInk />
        </Button>
        <CopyButton text={curl}>Copy as cURL</CopyButton>
        {draft === UNTOUCHED ? null : (
          <Button
            variant="quiet"
            icon={<RotateCcw aria-hidden="true" className="size-3.5" />}
            onClick={() => resetDraft(call.id)}
          >
            Put the example back
          </Button>
        )}
      </div>
    </form>
  );
}
