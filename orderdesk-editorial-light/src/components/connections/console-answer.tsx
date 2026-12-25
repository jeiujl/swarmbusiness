"use client";

import clsx from "clsx";
import { Ban, CircleCheck, Download, ExternalLink } from "lucide-react";
import { useState } from "react";
import { fileSize, type Answer } from "@/components/connections/answer";
import type { ApiCall } from "@/components/connections/calls";
import { CopyButton } from "@/components/connections/code";
import { stop, useConsole } from "@/components/connections/console-state";
import { hidesSomething, JsonTree } from "@/components/connections/json-tree";
import { Button, Spinner } from "@/components/ui";
import { download } from "@/lib/download";
import { count } from "@/lib/format";
import type { ProblemCode, PROBLEMS } from "@/server/http/problem";

/** The right half of the console: what the server said, in words first and in full below. */

const WORDS: Record<number, string> = { 200: "OK", 201: "Created", 202: "Accepted", 204: "No content" };

interface Problem {
  title: string;
  detail: string;
  code: ProblemCode;
  errors?: { path: string; message: string }[];
}

const isProblem = (json: unknown): json is Problem =>
  typeof json === "object" && json !== null && "code" in json && "detail" in json;

export const milliseconds = (ms: number) => (ms < 1 ? "under 1 ms" : `${count(ms)} ms`);

function ProblemInWords({ problem, problems }: { problem: Problem; problems: typeof PROBLEMS }) {
  return (
    <div className="text-body text-pretty">
      <p>{problem.detail}</p>
      {problem.errors ? (
        <ul className="mt-2 flex flex-col gap-1 text-small">
          {problem.errors.map(({ path, message }) => (
            <li key={`${path} ${message}`}>
              {path ? <code className="font-mono font-medium">{path}</code> : null} {message}
            </li>
          ))}
        </ul>
      ) : null}
      <p className="mt-2 text-ink-2">{problems[problem.code]?.fix}</p>
    </div>
  );
}

/** Opens in a tab of its own, where the browser shows a PDF better than any page could. */
function openFile(blob: Blob) {
  const url = URL.createObjectURL(blob);
  window.open(url, "_blank", "noopener");
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function Actions({ answer: { file, text }, unfolded, onFold }: { answer: Answer; unfolded: boolean | null; onFold: () => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {file ? (
        <>
          <Button
            size="sm"
            icon={<Download aria-hidden="true" className="size-3.5" />}
            onClick={() => download(file.name, file.blob)}
          >
            Save the file
          </Button>
          {text === null ? (
            <Button
              size="sm"
              icon={<ExternalLink aria-hidden="true" className="size-3.5" />}
              onClick={() => openFile(file.blob)}
            >
              Open in a new tab
            </Button>
          ) : null}
        </>
      ) : null}
      {unfolded === null ? null : (
        <Button size="sm" onClick={onFold}>
          {unfolded ? "Fold" : "Unfold all"}
        </Button>
      )}
      {text ? (
        <CopyButton size="sm" text={() => text}>
          Copy
        </CopyButton>
      ) : null}
    </div>
  );
}

function Answered({ answer, words, problems }: { answer: Answer; words: string | null; problems: typeof PROBLEMS }) {
  const [unfolded, setUnfolded] = useState(false);
  const { status, ms, bytes, json, text, requestId, left, repeated } = answer;
  const well = status < 400;
  const Icon = well ? CircleCheck : Ban;
  return (
    <>
      <div className="flex flex-col gap-3 border-b border-line p-5">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-body">
            <span className={clsx("flex items-center gap-1.5 text-lead font-medium", well ? "text-good" : "text-stop")}>
              <Icon aria-hidden="true" className="size-4" />
              {status} {isProblem(json) ? json.title : WORDS[status]}
            </span>
            <span className="text-ink-2">{milliseconds(ms)}</span>
            <span className="text-ink-2">{fileSize(bytes)}</span>
          </p>
          <Actions
            answer={answer}
            unfolded={hidesSomething(json) ? unfolded : null}
            onFold={() => setUnfolded(!unfolded)}
          />
        </div>
        {isProblem(json) ? <ProblemInWords problem={json} problems={problems} /> : null}
        {words ? <p className="text-body text-pretty">{words}</p> : null}
        {repeated ? <p className="text-small text-ink-2">This is the first answer again. Nothing was done twice.</p> : null}
      </div>
      <div
        role="region"
        aria-label="The answer in full"
        tabIndex={0}
        className="min-h-0 flex-1 overflow-auto bg-desk p-3 focus-visible:-outline-offset-2"
      >
        {json !== undefined ? (
          <JsonTree key={String(unfolded)} value={json} unfolded={unfolded} />
        ) : text !== null ? (
          <pre className="px-2 font-mono text-small leading-5.5">{text}</pre>
        ) : (
          <p className="px-2 text-small text-ink-2">
            {bytes > 0 ? "This is a file and not text. Save it or open it." : "The answer is empty."}
          </p>
        )}
      </div>
      <p className="flex flex-wrap gap-x-6 gap-y-1 border-t border-line px-5 py-2.5 text-small text-ink-3">
        {requestId ? (
          <span>
            Request <span className="font-mono">{requestId}</span>
          </span>
        ) : null}
        {left !== null ? <span>{count(left)} calls left this minute</span> : null}
      </p>
    </>
  );
}

export function AnswerPane({
  call,
  problems,
  className,
}: {
  call: ApiCall;
  problems: typeof PROBLEMS;
  className?: string;
}) {
  const outcome = useConsole((s) => s.outcomes[call.id]);
  const waiting = useConsole((s) => s.running === call.id);

  return (
    <div
      aria-busy={waiting}
      // Under the request it grows once, and then stays as it is whatever comes back.
      className={clsx("flex min-w-0 flex-col @4xl:h-auto", outcome || waiting ? "h-[34rem]" : "min-h-40", className)}
    >
      {waiting ? (
        <div className="flex items-center justify-between gap-4 p-5">
          <span className="flex items-center gap-2 text-body text-ink-2">
            <Spinner />
            Waiting for the server
          </span>
          <Button size="sm" onClick={stop}>
            Stop
          </Button>
        </div>
      ) : !outcome ? (
        <div className="flex flex-col gap-2 p-5 text-body">
          <p className="text-lead font-medium">The answer comes here</p>
          {call.answers.map(({ status, about }) => (
            <p key={status} className="text-pretty">
              <span className="font-medium">{status}</span> <span className="text-ink-2">{about}</span>
            </p>
          ))}
        </div>
      ) : outcome.kind === "nothing" ? (
        <div role="alert" className="flex flex-col gap-2 p-5 text-body">
          <p className="flex items-center gap-1.5 text-lead font-medium text-stop">
            <Ban aria-hidden="true" className="size-4" />
            No answer
          </p>
          <p className="text-pretty">{outcome.why}</p>
        </div>
      ) : (
        <Answered key={outcome.answer.requestId} answer={outcome.answer} words={outcome.words} problems={problems} />
      )}
    </div>
  );
}
