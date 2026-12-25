"use client";

import { useState, type ReactNode } from "react";
import { Code, Mono } from "@/components/connections/code";
import { SNIPPETS, SPECIMEN, type SnippetId } from "@/components/connections/snippets";
import { Fact, Facts, Segmented } from "@/components/ui";

/** For whoever writes the program on the ERP's side. */

const headers = (expected: string): { name: string; value: string; about: ReactNode }[] => [
  {
    name: "OrderDesk-Signature",
    value: `t=${SPECIMEN.timestamp},v1=${expected.slice(0, 6)}…`,
    about: "When it was sent, in seconds since 1970, and the signature.",
  },
  {
    name: "OrderDesk-Delivery",
    value: "dlv_…",
    about: "The same each time an order is sent again, so your side can tell a repeat from a new order.",
  },
  { name: "OrderDesk-Event", value: "quote.released", about: "The only kind there is so far." },
];

export function Signatures({ expected }: { expected: string }) {
  const [language, setLanguage] = useState<SnippetId>("node");
  const snippet = SNIPPETS.find(({ id }) => id === language)!;
  return (
    // Side by side only where the lines of a program fit.
    <div className="grid items-start gap-x-14 gap-y-10 min-[1360px]:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="grid min-w-0 gap-x-10 gap-y-8 md:max-[1359px]:grid-cols-2">
        <div>
          <h3 className="text-lead font-medium">What arrives</h3>
          <p className="mt-1 text-body text-pretty">A POST with the quote as JSON, and these headers.</p>
          <dl className="mt-3 border-t border-line">
            {headers(expected).map(({ name, value, about }) => (
              <div key={name} className="border-b border-line py-3">
                <dt className="font-mono text-small break-words">
                  <span className="font-medium">{name}:</span> {value}
                </dt>
                <dd className="mt-1 text-small text-pretty text-ink-2">{about}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div>
          <h3 className="text-lead font-medium">What to answer</h3>
          <ul className="mt-1 flex flex-col gap-2 text-body text-pretty">
            <li>
              2xx within ten seconds means you have it. Add <Mono>{'{"reference": "SO-10021"}'}</Mono> as JSON, and the
              quote shows your order number.
            </li>
            <li>
              408, 425, 429, 5xx or no answer means later. It is sent again after 1, 5 and 30 minutes, and then after 2,
              6, 12 and 24 hours.
            </li>
            <li>Anything else means no. It is not sent again until somebody releases the quote once more.</li>
          </ul>
        </div>
      </div>
      <div className="min-w-0">
        <h3 className="text-lead font-medium">How to check it</h3>
        <ol className="mt-1 list-decimal space-y-1.5 pl-5 text-body text-pretty marker:text-ink-3">
          <li>
            Take <Mono>t</Mono> and <Mono>v1</Mono> from the header. Refuse it when t is more than five minutes off.
          </li>
          <li>
            Put t, a dot and the body together, with the body exactly as it arrived, and make an HMAC-SHA256 of that
            with your secret.
          </li>
          <li>Compare the result, as hex, with v1. Use a comparison that takes the same time for any input.</li>
        </ol>
        <Segmented
          label="Language"
          className="mt-5"
          options={SNIPPETS.map(({ id, label }) => ({ value: id, label }))}
          value={language}
          onChange={setLanguage}
        />
        <Code text={snippet.code} label={`Copy the ${snippet.label} code`} wrap={false} className="mt-3" />
        <h4 className="mt-6 text-body font-medium">Numbers to try it with</h4>
        <Facts layout="list" className="mt-1 border-y border-line [&_dd]:font-mono [&_dd]:text-small [&_dd]:break-all">
          <Fact label="Secret">{SPECIMEN.secret}</Fact>
          <Fact label="t">{SPECIMEN.timestamp}</Fact>
          <Fact label="Body">{SPECIMEN.body}</Fact>
          <Fact label="v1 has to be">{expected}</Fact>
        </Facts>
        <p className="mt-3 text-small text-pretty text-ink-2">
          This t is long past, so leave the check of its age out while you try them. Email that comes in is signed too.
          The server checks that itself, with RESEND_WEBHOOK_SECRET.
        </p>
      </div>
    </div>
  );
}
