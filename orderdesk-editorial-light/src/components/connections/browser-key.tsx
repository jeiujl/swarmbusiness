"use client";

import { useRef, useState, type FormEvent } from "react";
import { Code, CopyButton } from "@/components/connections/code";
import { Button, Fact, Facts, Field, Notice, Skeleton, TextInput, toast } from "@/components/ui";
import { ApiError, forgetKey, openSandbox, saveKey, useServerLink } from "@/lib/api-client";
import { clockTime, weekdayDate } from "@/lib/format";
import type { ServerStatus } from "@/server/api/schemas";

/** The key this browser calls the server with: getting one, what it opens, and taking it away. */

const LOOKS_RIGHT = /^od_(live|test)_[A-Za-z0-9]{8,}$/;

/** Enough to tell two keys apart, and no use to anybody else. */
const masked = (key: string) => `${key.slice(0, 12)}…`;

const listed = (words: string[]) => new Intl.ListFormat("en-US").format(words);

function KeyForm({ autoFocus, onDone }: { autoFocus: boolean; onDone: () => void }) {
  const [typed, setTyped] = useState("");
  const [wrong, setWrong] = useState(false);
  const { checking } = useServerLink();

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!LOOKS_RIGHT.test(typed.trim())) return setWrong(true);
    await saveKey(typed);
    onDone();
  };

  return (
    <form onSubmit={(event) => void save(event)} className="flex max-w-[34rem] flex-wrap items-end gap-2">
      <Field
        label="API key"
        className="min-w-60 flex-1"
        error={wrong ? "A key starts with od_live_ or od_test_. Copy all of it." : undefined}
      >
        {(id, aria) => (
          <TextInput
            id={id}
            {...aria}
            type="password"
            autoFocus={autoFocus}
            autoComplete="off"
            spellCheck={false}
            value={typed}
            onChange={(event) => {
              setTyped(event.target.value);
              setWrong(false);
            }}
          />
        )}
      </Field>
      <Button type="submit" variant="primary" busy={checking} className={wrong ? "mb-6" : undefined}>
        Save key
      </Button>
    </form>
  );
}

function Accepted({ apiKey, status, onRemove }: { apiKey: string; status: ServerStatus; onRemove: () => void }) {
  const { organization, key, person } = status.access!;
  const sandbox = status.mode === "sandbox";
  return (
    <div className="flex flex-col items-start gap-5">
      <Facts className="gap-x-10">
        <Fact label="Key">
          <span className="font-mono">{masked(apiKey)}</span>
        </Fact>
        <Fact label="Opens">{sandbox ? `${organization.name}, your own copy` : organization.name}</Fact>
        <Fact label="Allows">{listed(key.scopes)}</Fact>
        <Fact label="Works until">
          {key.expiresAt ? `${weekdayDate(key.expiresAt)}, ${clockTime(key.expiresAt)}` : "You revoke it"}
        </Fact>
        <Fact label="Speaks for">{person ? person.name : "Whoever is at this desk"}</Fact>
      </Facts>
      <div className="flex flex-wrap gap-2">
        {sandbox ? <CopyButton text={() => apiKey}>Copy key</CopyButton> : null}
        <Button onClick={onRemove}>Remove key</Button>
      </div>
    </div>
  );
}

const HOW_TO_MAKE_ONE = 'npm run api:key -- --name "Front counter" --scopes read,write';

export function BrowserKey() {
  const { key, status, problem, checking } = useServerLink();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  // The button that was pressed goes away. Whoever pressed it should not be left nowhere.
  const box = useRef<HTMLDivElement>(null);
  const settle = () => {
    setTyping(false);
    box.current?.focus();
  };

  const sandbox = status?.mode === "sandbox";
  const refused = key !== null && problem?.status === 401;

  const getOne = async () => {
    setBusy(true);
    setFailure(null);
    try {
      await openSandbox();
      toast({ title: "Sandbox key saved in this browser", body: "It opens a copy of the demo that only you can see." });
      settle();
    } catch (error) {
      setFailure(error instanceof ApiError ? error.message : "Something went wrong. Try again.");
    }
    setBusy(false);
  };

  const remove = async () => {
    const old = key!;
    await forgetKey();
    settle();
    toast({ title: "Key removed from this browser", action: { label: "Put it back", run: () => void saveKey(old) } });
  };

  const content = () => {
    if (!status) {
      if (checking || !problem) return <Waiting />;
      return <p className="text-body text-ink-2">{key ? `${masked(key)} is saved. ` : ""}The server has to answer first.</p>;
    }
    if (key && status.access) {
      return <Accepted apiKey={key} status={status} onRemove={() => void remove()} />;
    }
    if (key && !refused) return <Waiting />;
    return (
      <div className="flex flex-col items-start gap-5">
        {refused ? (
          <Notice live tone="check" title={`${masked(key)} no longer works`} className="w-full">
            {sandbox
              ? "Sandbox keys last a day, or until the server restarts. A new one opens a fresh copy of the demo."
              : `${problem.message} Save another one, or make one on the server.`}
          </Notice>
        ) : null}
        {sandbox ? (
          <>
            {refused ? null : (
              <p className="max-w-[72ch] text-body text-pretty">
                This server runs on a sandbox. A key opens a copy of the demo that only you can see: its catalog,
                accounts, prices and a few requests.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" busy={busy} onClick={() => void getOne()}>
                {refused ? "Get a new sandbox key" : "Get a sandbox key"}
              </Button>
              {typing ? null : <Button onClick={() => setTyping(true)}>Use a key I have</Button>}
            </div>
          </>
        ) : null}
        {failure ? (
          <Notice live tone="stop" title="There is no new key yet">
            {failure}
          </Notice>
        ) : null}
        {typing || !sandbox ? <KeyForm autoFocus={typing} onDone={settle} /> : null}
        {sandbox ? null : (
          <div className="w-full max-w-[34rem]">
            <p className="text-body text-ink-2">Make one on the server. It is shown once.</p>
            <Code text={HOW_TO_MAKE_ONE} label="Copy the command" className="mt-2" />
          </div>
        )}
      </div>
    );
  };

  return (
    <div ref={box} tabIndex={-1} className="min-h-23 outline-none">
      {content()}
    </div>
  );
}

const Waiting = () => (
  <div>
    <span className="sr-only">Checking</span>
    <Skeleton className="mt-1 h-3.5 w-full max-w-[34rem]" />
    <Skeleton className="mt-8 h-9 w-40" />
  </div>
);
