"use client";

import clsx from "clsx";
import { Search, X } from "lucide-react";
import { useCallback, useId, useMemo, useState, type ReactNode } from "react";
import { PriceLadder } from "@/components/approvals/price-ladder";
import { asWritten, type LineView } from "@/components/order/line-view";
import { Landing } from "@/components/shell/task";
import { announce, Button, Fact, Facts, Kbd, NumberInput, Quoted, TextInput } from "@/components/ui";
import { BRANCHES } from "@/data/company";
import { TIER_LABEL } from "@/data/categories";
import { useCommands, type Command } from "@/lib/commands";
import { count, money, percent, plural } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { accountName } from "@/lib/inbox-filters";
import { ASK_REASONS } from "@/lib/labels";
import { useMe } from "@/lib/store";
import { needLabel } from "../words";
import { ChoiceForm, ChoiceRow, choiceFrame } from "./choice-row";
import { ItemPicker } from "./item-picker";
import { choicesFor, leaveItOff, typedChoice, wordingOf, type Choice, type RunQuestion } from "./questions";
import { answer, orderIn } from "./session";

/** Who is asking, and what else about their order bears on the answer. */
function About({ question: { open, view } }: { question: RunQuestion }) {
  const now = useNow();
  const { customer, tier, lines } = open.order;
  const need = now ? needLabel(open, now) : null;
  const rush = open.result.header.rush?.value;
  return (
    <Facts>
      <Fact label="Account">
        {customer ? customer.name : `${accountName({ doc: open.doc, open })}, no account on file`}
      </Fact>
      {view ? (
        <>
          <Fact label="Pricing">{TIER_LABEL[tier]}</Fact>
          <Fact label="Line">
            {view.n} of {lines.length}
          </Fact>
        </>
      ) : null}
      {need || rush ? (
        <Fact label="Needed">
          <span className={clsx(need?.late && "font-medium text-stop")}>{need?.words}</span>
          {rush ? (
            <Quoted className={clsx("rounded-sheet bg-canary px-1 text-ink!", need && "ml-2")}>{rush}</Quoted>
          ) : null}
        </Fact>
      ) : null}
    </Facts>
  );
}

/** Where the stock is, for a line that is short or late. */
function WhereItIs({ view: { line, ctx } }: { view: LineView }) {
  const { sku, stock } = line;
  return (
    <Facts className="border-y border-line py-3">
      {BRANCHES.map(({ id, city }) => (
        <Fact key={id} label={id === ctx.branch ? `${city}, their branch` : city}>
          {count(sku!.stock[id])}
        </Fact>
      ))}
      <Fact label="They want">{count(line.qty)}</Fact>
      <Fact label="From the vendor">{plural(sku!.leadDays, "day")}</Fact>
      {stock!.meetsNeedBy === null ? null : (
        <Fact label="Needed in">{ctx.needByDays! <= 0 ? "Today" : plural(ctx.needByDays!, "day")}</Fact>
      )}
    </Facts>
  );
}

/** What there is to weigh before the choices: the price against cost and floor, or the stock by branch. */
function Evidence({ question: { kind, view } }: { question: RunQuestion }) {
  if (!view) return null;
  if (kind === "stock") return <WhereItIs view={view} />;
  if (kind !== "price" && kind !== "allow") return null;
  const { line, decision, ctx } = view;
  const { basis } = line.price!;
  const paid = ctx.customer?.lastPaid[line.sku!.id]?.price;
  const label = decision.exception ? "Asked" : decision.price != null ? "Priced at" : basis === "requested" ? "They ask" : "Last paid";
  return <PriceLadder price={line.price!} asked={line.unitPrice} askedLabel={label} lastPaid={paid} />;
}

/** A figure of their own, and what it would mean before it is taken. */
function TypedChoice({
  question,
  choice,
  keys,
  fieldId,
  onTake,
}: {
  question: RunQuestion;
  choice: Choice;
  keys: string;
  fieldId: string;
  onTake: (choice: Choice) => void;
}) {
  const me = useMe();
  const { view, kind, answer: given } = question;
  const isPrice = kind !== "quantity";
  const [value, setValue] = useState<number | null>(null);
  const typed = typedChoice(question, value, me);
  const { after, act } = typed ?? {};
  return (
    <ChoiceForm keys={keys} given={given?.choiceId === "type"} label={<label htmlFor={fieldId}>{choice.label}</label>}>
      <form
        className="flex flex-wrap items-center gap-x-3 gap-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (typed) onTake(typed);
        }}
      >
        <NumberInput
          id={fieldId}
          value={value}
          onChange={setValue}
          min={isPrice ? 0.01 : 1}
          max={999_999}
          step={isPrice ? 0.05 : 1}
          decimals={isPrice ? 2 : 0}
          before={isPrice ? "$" : undefined}
          after={isPrice ? undefined : view!.line.sku?.uom}
          onKeyDown={(event) => {
            if (event.key === "Escape") event.currentTarget.blur();
          }}
          className="w-36!"
        />
        <Button type="submit" size="sm" disabled={!typed}>
          {typed?.label ?? (isPrice ? "Use this price" : "Set quantity")}
        </Button>
        {after ? (
          <p className="text-small text-ink-2" aria-live="polite">
            {percent(after.marginPct)} margin
            {act?.do === "ask" && me.role === "rep" ? ", under the floor, so a manager has to approve it" : null}
          </p>
        ) : null}
      </form>
    </ChoiceForm>
  );
}

/** Selling under the floor needs a reason on the record. The usual ones are one key away. */
function Reasons({ choice, onPick, onBack }: { choice: Choice; onPick: (reason: string) => void; onBack: () => void }) {
  const id = useId();
  const [words, setWords] = useState("");
  return (
    <>
      <div className="flex flex-col gap-2">
        {ASK_REASONS.map((reason, i) => (
          <button
            key={reason}
            type="button"
            onClick={() => onPick(reason)}
            className={clsx(
              choiceFrame(false, false),
              "grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-2 font-medium transition-colors hover:border-ink hover:bg-desk touch:grid-cols-1",
            )}
          >
            <span aria-hidden="true" className="touch:hidden">
              <Kbd keys={String(i + 1)} />
            </span>
            {reason}
          </button>
        ))}
        <ChoiceForm keys={String(ASK_REASONS.length + 1)} given={false} label={<label htmlFor={id}>Something else</label>}>
          <form
            className="flex items-center gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (words.trim()) onPick(words.trim());
            }}
          >
            <div className="min-w-0 max-w-md flex-1">
              <TextInput
                id={id}
                data-run-reason
                value={words}
                onChange={(event) => setWords(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") event.currentTarget.blur();
                }}
              />
            </div>
            <Button type="submit" size="sm" disabled={!words.trim()}>
              {choice.act.do === "ask" ? "Send" : "Use this"}
            </Button>
          </form>
        </ChoiceForm>
      </div>
      <div className="mt-4">
        <Button variant="quiet" size="sm" className="-ml-2.5" onClick={onBack}>
          Back to the question
          <Kbd keys="escape" className="touch:hidden" />
        </Button>
      </div>
    </>
  );
}

const Side = ({ children }: { children: ReactNode }) => <div className="mt-4 flex flex-wrap gap-1">{children}</div>;

/** One question, everything needed to answer it, and the ways to. Keyed by question, so it starts fresh. */
export function QuestionView({ question, message }: { question: RunQuestion; message?: ReactNode }) {
  const me = useMe();
  const { kind, view, open, answer: given } = question;
  const { title, detail } = wordingOf(question);
  const choices = useMemo(() => choicesFor(question, me), [question, me]);
  const [asking, setAsking] = useState<Choice | null>(null);
  const [searching, setSearching] = useState(false);
  const fieldId = useId();

  const commit = useCallback(
    (choice: Choice, reason?: string) => {
      if (answer(question, choice, reason)) announce(choice.said);
    },
    [question],
  );
  const take = useCallback(
    (choice: Choice) => {
      switch (choice.act.do) {
        case "type":
          return document.getElementById(fieldId)?.focus();
        case "source":
          return orderIn(question, choice);
        case "ask":
          return setAsking(choice);
        default:
          commit(choice);
      }
    },
    [question, commit, fieldId],
  );

  // Someone else's ask is worth a look, so Enter does not answer it.
  const suggested = kind !== "allow";
  useCommands(
    useMemo((): Command[] => {
      const key = (id: string, keys: string, label: string, run: () => void): Command => ({
        id: `run.${id}`,
        keys,
        label,
        group: "Morning run",
        unlisted: true,
        run,
      });
      if (asking) {
        return [
          ...ASK_REASONS.map((reason, i) => key(`reason.${i + 1}`, String(i + 1), reason, () => commit(asking, reason))),
          key("reason.other", String(ASK_REASONS.length + 1), "Another reason", () =>
            document.querySelector<HTMLElement>("[data-run-reason]")?.focus(),
          ),
          key("reason.back", "escape", "Back to the question", () => setAsking(null)),
        ];
      }
      return [
        ...choices.map((choice, i) => key(`choice.${i + 1}`, String(i + 1), choice.label, () => take(choice))),
        ...(suggested ? [key("accept", "enter", "Take our suggestion", () => take(choices[0]))] : []),
        ...(view
          ? [
              key("another-item", "s", "Another item", () => setSearching(true)),
              key("leave-off", "x", "Leave the line off", () => commit(leaveItOff)),
            ]
          : []),
      ];
    }, [asking, choices, commit, suggested, take, view]),
  );

  return (
    <article className="@container w-full max-w-[46rem]">
      <About question={question} />
      {view ? (
        <p className="mt-6 font-serif text-heading text-pretty">
          <Quoted className="text-ink!">{asWritten(view.read)}</Quoted>
        </p>
      ) : null}
      {message}
      <Landing key={asking ? "why" : "question"} className={clsx(view ? "mt-3" : "mt-6")}>
        {asking ? `Why sell at ${money(asking.act.do === "ask" ? asking.act.price : 0)}?` : title}
      </Landing>
      {asking ? (
        <p className="mt-1.5 text-pretty text-ink-2">
          {me.role === "manager" ? "It goes on the record with your name." : "This goes to the manager with the price."}
        </p>
      ) : detail ? (
        <p className="mt-1.5 text-pretty text-ink-2">{detail}</p>
      ) : null}

      <div className="mt-5">
        {asking ? (
          <Reasons choice={asking} onPick={(reason) => commit(asking, reason)} onBack={() => setAsking(null)} />
        ) : (
          <>
            <Evidence question={question} />
            <div role="group" aria-label="Answers" className="mt-5 flex flex-col gap-2 first:mt-0">
              {choices.map((choice, i) => {
                const keys = i === 0 && suggested ? "enter" : String(i + 1);
                return choice.act.do === "type" ? (
                  <TypedChoice
                    key={choice.id}
                    question={question}
                    choice={choice}
                    keys={keys}
                    fieldId={fieldId}
                    onTake={take}
                  />
                ) : (
                  <ChoiceRow
                    key={choice.id}
                    choice={choice}
                    keys={keys}
                    first={i === 0 && suggested}
                    given={given?.choiceId === choice.id}
                    showStock={kind !== "price" && kind !== "allow"}
                    onTake={() => take(choice)}
                  />
                );
              })}
            </div>
            {view ? (
              <Side>
                <Button
                  variant={given && !choices.some(({ id }) => id === given.choiceId) && given.choiceId !== "off" ? "secondary" : "quiet"}
                  size="sm"
                  icon={<Search className="size-3.5" />}
                  onClick={() => setSearching(true)}
                >
                  Another item
                  <Kbd keys="s" className="touch:hidden" />
                </Button>
                <Button
                  variant={given?.choiceId === "off" ? "secondary" : "quiet"}
                  size="sm"
                  aria-pressed={given?.choiceId === "off" || undefined}
                  icon={<X className="size-3.5" />}
                  onClick={() => commit(leaveItOff)}
                >
                  Leave it off
                  <Kbd keys="x" className="touch:hidden" />
                </Button>
              </Side>
            ) : null}
          </>
        )}
      </div>
      {view ? (
        <ItemPicker
          view={view}
          open={searching}
          onClose={() => setSearching(false)}
          onPick={(choice) => {
            setSearching(false);
            commit(choice);
          }}
        />
      ) : null}
      <span className="sr-only">{open.doc.id}</span>
    </article>
  );
}
