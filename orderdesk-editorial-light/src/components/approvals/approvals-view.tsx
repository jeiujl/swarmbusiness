"use client";

import { useCallback, useMemo, useState } from "react";
import { Unread } from "@/components/inbox/words";
import { signInAs } from "@/components/shell/person-menu";
import { Button, EmptyState, Notice, Page, Segmented, Skeleton, toast } from "@/components/ui";
import { PEOPLE } from "@/data/company";
import {
  ANSWERED_DEFAULTS,
  answerAsk,
  tally,
  useAsks,
  withdraw,
  type AnsweredFilters,
  type Ask,
} from "@/lib/asks";
import { useCommands, type Command } from "@/lib/commands";
import { money, unitMoney } from "@/lib/format";
import { useFilters, useNow } from "@/lib/hooks";
import { useGoTo } from "@/lib/inbox";
import { useListKeys } from "@/lib/list";
import { useSettling } from "@/lib/settling";
import { useMe } from "@/lib/store";
import { AnsweredTable } from "./answered-table";
import { accountOf, AskItem } from "./ask-item";
import { DeclineDialog } from "./decline-dialog";

const MANAGER = PEOPLE.find((person) => person.role === "manager")!;
const firstName = (name: string) => name.split(" ")[0];

function approve(ask: Ask, price?: number) {
  const granted = price === undefined || price === ask.exception.price ? undefined : price;
  const undo = answerAsk(ask, { approved: true, granted });
  toast({
    title: `Approved ${unitMoney(granted ?? ask.exception.price)} for ${accountOf(ask)}`,
    body: `${firstName(ask.exception.askedBy)} can go on with the order.`,
    action: { label: "Undo", run: undo },
  });
}

function decline(ask: Ask, note: string | undefined, hold: number | undefined) {
  const undo = answerAsk(ask, { approved: false, note }, hold);
  toast({
    title: `Declined ${unitMoney(ask.exception.price)} for ${accountOf(ask)}`,
    body:
      hold === undefined
        ? `The line goes back to ${firstName(ask.exception.askedBy)}.`
        : `${ask.line.sku!.mpn} goes out at ${unitMoney(hold)}.`,
    action: { label: "Undo", run: undo },
  });
}

function takeBack(ask: Ask, hold: number) {
  const undo = withdraw(ask, hold);
  toast({
    title: `${ask.line.sku!.mpn} is back at ${unitMoney(hold)}`,
    body: `${MANAGER.name} no longer has to answer.`,
    action: { label: "Undo", run: undo },
  });
}

/** What waits, and what it would cost to say yes to all of it. */
function Description({ waiting }: { waiting: Ask[] }) {
  if (waiting.length === 0) return <>Prices under the floor need a manager. Nothing waits right now.</>;
  const { givenUp } = tally(waiting);
  return (
    <>
      {waiting.length === 1
        ? "One price under the floor waits for an answer. A yes gives up "
        : `${waiting.length} prices under the floor wait for an answer. Yes to all of them gives up `}
      {money(givenUp)}.
    </>
  );
}

function Waiting({ waiting, asks }: { waiting: Ask[]; asks: Ask[] }) {
  const me = useMe();
  const goTo = useGoTo();
  const manager = me.role === "manager";
  const [declining, setDeclining] = useState<Ask | null>(null);

  const ids = useMemo(() => waiting.map(({ id }) => id), [waiting]);
  const open = useCallback(
    (id: string) => {
      const ask = waiting.find((each) => each.id === id);
      if (ask) goTo(ask.docId);
    },
    [waiting, goTo],
  );
  const list = useListKeys({ ids, noun: "asks", open, selectable: false });
  const settling = useSettling(waiting.length);
  // The keys always answer something you can see marked, from the first moment on.
  const current = waiting.find(({ id }) => id === list.at) ?? waiting[0];

  useCommands(
    useMemo((): Command[] => {
      if (!manager || !current) return [];
      const about = `${current.line.sku!.mpn} at ${unitMoney(current.exception.price)}`;
      return [
        { id: "approvals.approve", label: `Approve ${about}`, group: "Approvals", keys: "y", run: () => approve(current) },
        {
          id: "approvals.other-price",
          label: "Approve another price",
          group: "Approvals",
          keys: "p",
          run: () =>
            document
              .querySelector<HTMLElement>(`[data-ask="${CSS.escape(current.id)}"] [aria-haspopup="dialog"]`)
              ?.click(),
        },
        { id: "approvals.decline", label: `Decline ${about}`, group: "Approvals", keys: "d", run: () => setDeclining(current) },
      ];
    }, [manager, current]),
  );

  return (
    <>
      {manager || !current ? null : (
        <Notice
          title="Only a manager can answer these"
          className="mt-5"
          action={
            <Button
              size="sm"
              onClick={() => {
                signInAs(MANAGER);
                // The button goes away with this notice, and the first ask is what it was for.
                list.goTo(current.id);
              }}
            >
              Switch to {MANAGER.name}
            </Button>
          }
        >
          In this demo you can sign in as the manager and answer them yourself.
        </Notice>
      )}
      {waiting.length === 0 ? (
        <EmptyState title="Nothing waits for an answer" className="px-0!">
          When a rep asks to sell something under its floor, it comes here with the reason and what it costs.
        </EmptyState>
      ) : (
        <ul aria-label="Waiting for an answer" className="@container mt-1 pl-5 max-sm:pl-3" {...settling}>
          {waiting.map((ask) => (
            <AskItem
              key={ask.id}
              ask={ask}
              asks={asks}
              current={ask === current}
              itemProps={list.itemProps(ask.id)}
              onApprove={approve}
              onDecline={setDeclining}
              onWithdraw={takeBack}
            />
          ))}
        </ul>
      )}
      {declining ? (
        <DeclineDialog
          ask={declining}
          onClose={() => setDeclining(null)}
          onDecline={(note, hold) => {
            setDeclining(null);
            decline(declining, note, hold);
          }}
        />
      ) : null}
    </>
  );
}

const DescriptionLoading = () => (
  <>
    <Unread>3 prices under the floor wait for an answer. Yes to all of them gives up $60.00.</Unread>
    <span className="sr-only">Reading the orders that wait for an answer</span>
  </>
);

/** What the server sends: the page at the size it will have. */
export const ApprovalsLoading = () => (
  <Page title="Approvals" description={<DescriptionLoading />}>
    <Segmented
      label="State"
      value="waiting"
      onChange={() => {}}
      options={[
        { value: "waiting", label: "Waiting" },
        { value: "answered", label: "Answered" },
      ]}
    />
    <Opening />
  </Page>
);

/** Every price a rep wants to sell under the floor, for the manager to answer, and the answers so far. */
export function ApprovalsView() {
  const now = useNow();
  const { asks, done } = useAsks();
  const [filters, change] = useFilters<AnsweredFilters>(ANSWERED_DEFAULTS);
  const waiting = useMemo(() => asks.filter(({ exception }) => exception.status === "waiting"), [asks]);
  const answered = useMemo(() => asks.filter(({ exception }) => exception.status !== "waiting"), [asks]);
  const ready = now !== null && done;
  const onAnswered = filters.state === "answered";

  const tab = (label: string, n: number) => (
    <>
      {label}
      {ready ? <span className="text-ink-3">{n}</span> : null}
    </>
  );

  return (
    <Page
      title="Approvals"
      description={ready ? <Description waiting={waiting} /> : <DescriptionLoading />}
    >
      <Segmented
        label="State"
        value={onAnswered ? "answered" : "waiting"}
        onChange={(state) => change({ ...ANSWERED_DEFAULTS, state })}
        options={[
          { value: "waiting", label: tab("Waiting", waiting.length) },
          { value: "answered", label: tab("Answered", answered.length) },
        ]}
      />
      {!ready ? (
        <Opening />
      ) : onAnswered ? (
        <div className="@container mt-5">
          <AnsweredTable asks={answered} filters={filters} onChange={change} />
        </div>
      ) : (
        <Waiting waiting={waiting} asks={asks} />
      )}
    </Page>
  );
}

const Opening = () => (
  <div aria-hidden="true" className="mt-1 pl-5">
    {[0, 1].map((i) => (
      <div key={i} className="flex flex-col gap-3 border-b border-line py-8">
        <Skeleton className="h-6 w-96 max-w-full" />
        <Skeleton className="h-4 w-72 max-w-full" />
        <Skeleton className="mt-6 h-20 w-full max-w-2xl" />
        <Skeleton className="mt-4 h-9 w-80 max-w-full" />
      </div>
    ))}
  </div>
);
