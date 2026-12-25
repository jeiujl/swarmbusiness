"use client";

import clsx from "clsx";
import { ChevronDown } from "lucide-react";
import { Fragment, useId, useState, type ReactNode } from "react";
import type { ApiCall, CallAccess, Field, Reference as Document } from "@/components/connections/calls";
import { canTry, findCalls } from "@/components/connections/find-calls";
import { linkClass } from "@/components/connections/section";
import { Button, SearchInput, Tabs } from "@/components/ui";
import { count, plural } from "@/lib/format";

/** Every call there is, out of the OpenAPI document. */

const NEEDS: Record<CallAccess, string> = {
  open: "Nothing",
  optional: "Nothing, a key tells more",
  read: "A key that can read",
  write: "A key that can write",
  admin: "A key for admin",
  signed: "The sender's signature",
  scheduler: "CRON_SECRET",
};

/** Breaks at a slash when it has to break. */
const Path = ({ path }: { path: string }) =>
  path.split(/(?=\/)/).map((part, i) => (
    <Fragment key={i}>
      {i > 0 ? <wbr /> : null}
      {part}
    </Fragment>
  ));

function Fields({ title, fields }: { title: string; fields: Field[] }) {
  return (
    <div>
      <h4 className="text-body font-medium">{title}</h4>
      <dl className="mt-1.5 border-t border-line">
        {fields.map(({ name, type, required, about }) => (
          <div
            key={name}
            className="grid gap-x-6 gap-y-0.5 border-b border-line py-2 text-small sm:grid-cols-[14rem_minmax(0,1fr)]"
          >
            <dt className="min-w-0">
              <code className="font-mono break-words">{name}</code>
              {required ? <span className="text-ink-2"> (required)</span> : null}
            </dt>
            <dd className="min-w-0 text-pretty text-ink-2">
              {/[.?]$/.test(about) || !about ? about : `${about}.`} {about ? <span className="text-ink-3">({type})</span> : type}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Details({ call, onTry }: { call: ApiCall; onTry: () => void }) {
  const { about, params, bodies, answers, problems, repeatable, speaksFor } = call;
  const notes: ReactNode[] = [
    about,
    repeatable ? "Send an Idempotency-Key with it, and it can be repeated without doing the work twice." : null,
    speaksFor ? "The header OrderDesk-Person names whoever the call is made for, when the key belongs to nobody." : null,
  ].filter(Boolean);
  return (
    <div className="flex flex-col gap-6 pt-4 pb-7">
      {notes.length > 0 ? (
        <div className="flex max-w-[72ch] flex-col gap-2 text-body text-pretty">
          {notes.map((note, i) => (
            <p key={i}>{note}</p>
          ))}
        </div>
      ) : null}
      {params.length > 0 ? (
        <Fields
          title="In the address"
          fields={params.map((param) =>
            param.fallback ? { ...param, about: `${param.about} Left out, it is ${param.fallback}.`.trim() } : param,
          )}
        />
      ) : null}
      {bodies
        .filter(({ fields }) => fields.length > 0)
        .map(({ type, fields }) => (
          <Fields key={type} title={`In the body, as ${type}`} fields={fields} />
        ))}
      <div className="text-body">
        <h4 className="font-medium">What comes back</h4>
        <ul className="mt-1.5 flex flex-col gap-1">
          {answers.map(({ status, about: words }) => (
            <li key={status}>
              <span className="font-medium">{status}</span> <span className="text-ink-2">{words}</span>
            </li>
          ))}
        </ul>
        {problems.length > 0 ? (
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-small">
            <span className="text-ink-2">Or one of these errors:</span>
            {problems.map((code) => (
              <a key={code} href={`#error-${code}`} className={clsx(linkClass, "font-mono font-normal")}>
                {code}
              </a>
            ))}
          </p>
        ) : null}
      </div>
      {canTry(call) ? (
        <Button size="sm" className="self-start" onClick={onTry}>
          Try this call
        </Button>
      ) : null}
    </div>
  );
}

const COLUMNS =
  "grid gap-x-6 gap-y-0.5 pr-10 pl-2 sm:grid-cols-[minmax(0,1fr)_10.5rem] lg:grid-cols-[minmax(0,6fr)_minmax(0,6fr)_10.5rem]";

function Row({ call, onTry }: { call: ApiCall; onTry: (callId: string) => void }) {
  const panel = useId();
  const [open, setOpen] = useState(false);
  const { method, path, summary, access } = call;
  return (
    <li className="border-b border-line">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panel}
          onClick={() => setOpen(!open)}
          className={clsx(
            COLUMNS,
            "relative w-full py-3 text-left text-body transition-colors hover:bg-desk focus-visible:-outline-offset-2",
          )}
        >
          <span className="flex min-w-0 gap-2 font-mono text-small leading-5 max-lg:order-2">
            <span className="w-12 shrink-0 font-medium">{method}</span>{" "}
            <span className="min-w-0 break-words">
              <Path path={path} />
            </span>
          </span>
          <span className="min-w-0 font-medium max-lg:order-1 max-lg:sm:col-span-2">{summary}</span>
          <span className="text-small leading-5 text-ink-2 max-lg:order-3">
            <span className="lg:sr-only">Needs: </span>
            {NEEDS[access]}
          </span>
          <ChevronDown
            aria-hidden="true"
            className={clsx("absolute top-3.5 right-2 size-4 text-ink-3 transition-transform", open && "rotate-180")}
          />
        </button>
      </h3>
      <div id={panel} hidden={!open} className="px-2">
        {open ? <Details call={call} onTry={() => onTry(call.id)} /> : null}
      </div>
    </li>
  );
}

const Rows = ({ calls, onTry }: { calls: ApiCall[]; onTry: (callId: string) => void }) => (
  <>
    <div aria-hidden="true" className={clsx(COLUMNS, "pb-2 text-micro font-medium text-ink-3 max-lg:hidden")}>
      <span>Call</span>
      <span>What it does</span>
      <span>Needs</span>
    </div>
    <ul className="border-t border-line">
      {calls.map((call) => (
        <Row key={call.id} call={call} onTry={onTry} />
      ))}
    </ul>
  </>
);

export function Reference({ document, onTry }: { document: Document; onTry: (callId: string) => void }) {
  const [group, setGroup] = useState(document.groups[0].name);
  const [query, setQuery] = useState("");
  const { groups, calls } = document;
  const found = findCalls(calls, query);

  return (
    <div className="flex flex-col gap-5">
      <SearchInput
        label="Find a call"
        className="w-full max-w-sm"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {query.trim() ? (
        <div>
          <p role="status" className="mb-3 text-body text-ink-2">
            {found.length === 0
              ? `No call has these words. Search the ${count(calls.length)} there are for quote, items or key.`
              : `${plural(found.length, "call")} of ${count(calls.length)}`}
          </p>
          {found.length > 0 ? <Rows calls={found} onTry={onTry} /> : null}
        </div>
      ) : (
        <Tabs
          label="Parts of the API"
          tabs={groups.map(({ name }) => ({
            value: name,
            label: name,
            count: calls.filter((call) => call.group === name).length,
          }))}
          value={group}
          onChange={setGroup}
        >
          {(name) => (
            <>
              <p className="mb-4 max-w-[72ch] text-body text-pretty text-ink-2">
                {groups.find((one) => one.name === name)!.about}
              </p>
              <Rows key={name} calls={calls.filter((call) => call.group === name)} onTry={onTry} />
            </>
          )}
        </Tabs>
      )}
    </div>
  );
}
