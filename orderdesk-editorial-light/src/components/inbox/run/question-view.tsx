"use client";

import clsx from "clsx";
import { Search, X } from "lucide-react";
import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { PriceLadder } from "@/components/approvals/price-ladder";
import { PRICE_FIELD, qtyField } from "@/components/order/fields";
import { ItemName } from "@/components/order/item-name";
import { useTakeStep } from "@/components/order/answer";
import type { LineView } from "@/components/order/line-view";
import { useRequest } from "@/components/quotes/actions";
import { Unbroken } from "@/components/quotes/unbroken";
import { Landing } from "@/components/shell/task";
import { writeBack } from "@/components/workbench/bench";
import { announce, Button, Fact, Facts, Kbd, KeyHint, NumberInput, TextInput, toast } from "@/components/ui";
import { BRANCHES } from "@/data/company";
import { TIER_LABEL } from "@/data/categories";
import { useCommands, type Command } from "@/lib/commands";
import { count, percent, plural, quantity, unitMoney, weekdayDate } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { isUntouched } from "@/lib/inbox";
import { accountName } from "@/lib/inbox-filters";
import { ASK_REASONS } from "@/lib/labels";
import type { PastOrder } from "@/lib/repeat";
import { useMe, useQuotes } from "@/lib/store";
import { useSettling } from "@/lib/settling";
import { useTyped } from "@/lib/typed";
import { Hurry, needLabel } from "../words";
import { ChoiceForm, ChoiceRow, choiceFrame } from "./choice-row";
import { ItemPicker } from "./item-picker";
import { choicesFor, leaveItOff, placeOf, sameAgain, typedChoice, wordingOf, wordsOf, type Choice, type RunQuestion } from "./questions";
import { RepeatForm } from "./repeat-form";
import { answer, orderIn } from "./session";
import { Words } from "./words";

/** Who is asking, and what else about their order bears on the answer. */
function About({ question }: { question: RunQuestion }) {
  const { open, view, taken } = question;
  const now = useNow();
  const { customer, tier, lines } = open.order;
  const need = now ? needLabel(open, now) : null;
  const { rush } = open.result.header;
  return (
    <Facts>
      <Fact label="Account">
        {customer ? customer.name : `${accountName({ doc: open.doc, open })}, no account on file`}
      </Fact>
      {view ? (
        <>
          <Fact label="Pricing">{TIER_LABEL[tier]}</Fact>
          <Fact label={taken && taken.at.length > 1 ? "Lines" : "Line"}>
            {placeOf(question)!.replace(/^lines? | lines$/g, "")} of {lines.length}
          </Fact>
        </>
      ) : null}
      {need || rush ? (
        <Fact label="Needed">
          <span className={clsx(need?.late && "font-medium text-stop")}>{need?.words}</span>
          {need && rush ? ", " : null}
          {rush ? <Hurry rush={rush} /> : null}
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
      <Fact label="They want">{quantity(line.qty)}</Fact>
      <Fact label="From the vendor">{plural(sku!.leadDays, "day")}</Fact>
      {stock!.meetsNeedBy === null ? null : (
        <Fact label="Needed in">{ctx.needByDays! <= 0 ? "Today" : plural(ctx.needByDays!, "day")}</Fact>
      )}
    </Facts>
  );
}

/** What there is to weigh before the choices: the price against cost and floor, or the stock by branch. */
function Evidence({ question: { kind, view, taken } }: { question: RunQuestion }) {
  if (!view) return null;
  if (kind === "stock") return <WhereItIs view={view} />;
  // How many of what: their words may not say it the way we do.
  if ((kind === "quantity" || kind === "above" || taken?.at.length === 1) && view.line.sku) {
    return (
      <p className="border-y border-line py-3">
        <ItemName item={view.line.sku} wrap />
      </p>
    );
  }
  if (kind !== "price" && kind !== "allow") return null;
  const { line, decision, ctx } = view;
  const { basis } = line.price!;
  const paid = ctx.customer?.lastPaid[line.sku!.id]?.price;
  const label = decision.exception ? "Asked" : decision.price != null ? "Priced at" : basis === "requested" ? "They ask" : "Last paid";
  return <PriceLadder price={line.price!} asked={line.unitPrice} askedLabel={label} lastPaid={paid} />;
}

const FIGURE = "run-figure";
const REASON = "run-reason";
const goToField = (id: string) => document.getElementById(id)?.focus();

/**
 * What was typed on a question and not sent yet: a figure of their own, and a reason
 * in their own words. It belongs to the question and not to the fields, because the
 * reason takes the place of the figure on the screen.
 */
function useUnsent(question: RunQuestion, asking: Choice | null) {
  const me = useMe();
  const [value, setValue] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [stuck, setStuck] = useState(false);
  /** What stands in the field for the figure, letter by letter. */
  const letters = useRef("");
  const isDone = useRef(false);
  const typed = typedChoice(question, value, me);
  const isTyped = () => value !== null || letters.current.trim() !== "" || reason.trim() !== "";
  /** A price under the floor needs a reason, so it cannot be taken on the way out without one. */
  const take = () => {
    isDone.current = asking
      ? reason.trim() !== "" && answer(question, asking, reason.trim())
      : typed !== null && typed.act.do !== "ask" && answer(question, typed);
    return isDone.current;
  };
  useTyped({
    save: () => {
      if (!isTyped() || take()) return true;
      setStuck(true);
      goToField(FIGURE);
      return false;
    },
    keep: () => {
      const { docId, open, kind, view } = question;
      // Another answer was given, or the order went on without this one.
      if (!isTyped() || isDone.current || !isUntouched(open)) return;
      if (take()) return;
      isDone.current = true;
      const figure = value === null ? `“${letters.current.trim()}”` : kind === "quantity" ? quantity(value) : unitMoney(value);
      toast({ title: `${figure} is not saved`, body: `Line ${view!.n} of ${docId} is still open.`, tone: "check" });
    },
  });
  return {
    value,
    setValue,
    typed,
    reason,
    setReason,
    /** Somebody wanted to go on, and this has to be settled first. */
    stuck,
    write: useCallback((text: string) => {
      letters.current = text;
      setStuck(false);
    }, []),
    clear: useCallback(() => {
      letters.current = "";
      setValue(null);
      setStuck(false);
    }, []),
    dropReason: useCallback(() => {
      setReason("");
      setStuck(false);
    }, []),
  };
}
type Unsent = ReturnType<typeof useUnsent>;

/** A figure of their own, and what it would mean before it is taken. */
function TypedChoice({
  question,
  choice,
  keys,
  unsent: { value, setValue, typed, stuck, write, clear },
  onTake,
}: {
  question: RunQuestion;
  choice: Choice;
  keys: string;
  unsent: Unsent;
  onTake: (choice: Choice) => void;
}) {
  const me = useMe();
  const { view, kind, answer: given } = question;
  const isPrice = kind !== "quantity";
  const { after, act } = typed ?? {};
  return (
    <ChoiceForm keys={keys} given={given?.choiceId === "type"} label={<label htmlFor={FIGURE}>{choice.label}</label>}>
      <form
        className="flex flex-wrap items-center gap-x-3 gap-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (typed) onTake(typed);
        }}
      >
        <NumberInput
          id={FIGURE}
          value={value}
          onChange={setValue}
          onInput={(event) => write(event.currentTarget.value)}
          keepWrong
          {...(isPrice ? PRICE_FIELD : qtyField(view!.line.sku?.uom))}
          after={isPrice ? undefined : view!.line.sku?.uom}
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            clear();
            event.currentTarget.blur();
          }}
          className="w-36!"
        />
        <Button type="submit" size="sm" disabled={!typed}>
          {typed?.label ?? (isPrice ? "Use this price" : "Set quantity")}
        </Button>
        {stuck ? (
          <p role="alert" className="text-small font-medium text-stop">
            {typed ? `${typed.label} first, or clear the field.` : "Enter a number or clear the field first."}
          </p>
        ) : after ? (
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
function Reasons({
  choice,
  unsent: { reason: words, setReason: setWords, stuck },
  onPick,
  onBack,
}: {
  choice: Choice;
  unsent: Unsent;
  onPick: (reason: string) => void;
  onBack: () => void;
}) {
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
        <ChoiceForm keys={String(ASK_REASONS.length + 1)} given={false} label={<label htmlFor={REASON}>Something else</label>}>
          <form
            className="flex items-center gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (words.trim()) onPick(words.trim());
            }}
          >
            <div className="min-w-0 max-w-md flex-1">
              <TextInput
                id={REASON}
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
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1">
        <Button variant="quiet" size="sm" className="-ml-2.5" onClick={onBack}>
          Back to the question
          <KeyHint keys="escape" />
        </Button>
        {stuck ? (
          <p role="alert" className="text-small font-medium text-stop">
            Choose a reason first, or go back to the question.
          </p>
        ) : null}
      </div>
    </>
  );
}

const Side = ({ children }: { children: ReactNode }) => <div className="mt-4 flex flex-wrap gap-1">{children}</div>;

/** One question, everything needed to answer it, and the ways to. Keyed by question, so it starts fresh. */
export function QuestionView({ question }: { question: RunQuestion }) {
  const me = useMe();
  const quotes = useQuotes();
  const { kind, view, open, taken, answer: given } = question;
  const { title, words, detail } = wordingOf(question, quotes);
  const choices = useMemo(() => choicesFor(question, me, quotes), [question, me, quotes]);
  const [asking, setAsking] = useState<Choice | null>(null);
  const [past, setPast] = useState<PastOrder | null>(null);
  /** Enter was pressed on a question it does not answer. */
  const [nudged, setNudged] = useState(false);
  const [searching, setSearching] = useState(false);
  const settling = useSettling(asking ?? past);
  const unsent = useUnsent(question, asking);
  const { clear, dropReason } = unsent;
  const said = choices.flatMap(({ act }) => (act.do === "close" ? act.answer.quote : []))[0] ?? null;
  const takeStep = useTakeStep(open, useRequest(said));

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
          return goToField(FIGURE);
        case "source":
          return orderIn(question, choice);
        case "ask":
          // Asking for their price is instead of a price of one's own.
          if (choice.id !== "type") clear();
          return setAsking(choice);
        case "look-back":
          return setPast(choice.act.past);
        case "reply":
          return writeBack();
        case "close":
          return takeStep(choice.act.answer, choice.act.step);
        default:
          commit(choice);
      }
    },
    [question, commit, clear, takeStep],
  );
  const backFromReason = useCallback(() => {
    dropReason();
    setAsking(null);
  }, [dropReason]);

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
          key("reason.other", String(ASK_REASONS.length + 1), "Another reason", () => goToField(REASON)),
          key("reason.back", "escape", "Back to the question", backFromReason),
        ];
      }
      if (past) return [key("repeat.back", "escape", "Back to the question", () => setPast(null))];
      return [
        ...choices.map((choice, i) => key(`choice.${i + 1}`, String(i + 1), choice.label, () => take(choice))),
        !suggested
          ? key("which", "enter", "Show which keys answer", () => setNudged(true))
          : choices[0].act.do === "type"
            ? key("type", "enter", choices[0].label, () => take(choices[0]))
            : key("accept", "enter", "Take our suggestion", () => take(choices[0])),
        ...(view && !taken
          ? [
              key("another-item", "s", "Another item", () => setSearching(true)),
              key("leave-off", "x", "Leave the line off", () => commit(leaveItOff)),
            ]
          : []),
      ];
    }, [asking, backFromReason, choices, commit, past, suggested, take, taken, view]),
  );

  return (
    <article className="@container w-full max-w-[46rem] pb-12" {...settling}>
      <About question={question} />
      {view ? (
        <p className="mt-6 text-heading text-pretty">
          <Words className="text-ink!">{wordsOf(question)}</Words>
        </p>
      ) : null}
      <Landing key={asking ? "why" : past ? "again" : "question"} className={clsx(view ? "mt-3" : "mt-6")}>
        {asking ? (
          `Why sell at ${unitMoney(asking.act.do === "ask" ? asking.act.price : 0)}?`
        ) : past ? (
          "How many of each this time?"
        ) : (
          <Unbroken>{title}</Unbroken>
        )}
      </Landing>
      {asking ? (
        <p className="mt-1.5 text-pretty text-ink-2">
          {me.role === "manager" ? "It goes on the record with your name." : "This goes to the manager with the price."}
        </p>
      ) : past ? (
        <p className="mt-1.5 text-pretty text-ink-2">
          Quote {past.quoteId}, {weekdayDate(past.at)}. Empty a field to leave that item out.
        </p>
      ) : (
        <>
          {words ? (
            <p className="mt-1.5 text-pretty">
              <Words>{words}</Words>
            </p>
          ) : null}
          {detail ? <p className="mt-1.5 text-pretty text-ink-2">{detail}</p> : null}
        </>
      )}

      <div className="mt-5">
        {asking ? (
          <Reasons choice={asking} unsent={unsent} onPick={(reason) => commit(asking, reason)} onBack={backFromReason} />
        ) : past ? (
          <RepeatForm
            view={view!}
            open={open}
            past={past}
            onAdd={(items) => commit(sameAgain(past, items))}
            onBack={() => setPast(null)}
          />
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
                    unsent={unsent}
                    onTake={take}
                  />
                ) : (
                  <ChoiceRow
                    key={choice.id}
                    choice={choice}
                    keys={keys}
                    first={i === 0 && suggested}
                    given={given?.choiceId === choice.id}
                    showStock={kind !== "price" && kind !== "allow" && kind !== "above"}
                    onTake={() => take(choice)}
                  />
                );
              })}
            </div>
            {suggested ? null : (
              <p role="status" className="mt-2 min-h-5 text-small text-ink-2 touch:hidden">
                {nudged ? "Enter does not answer for a manager. Press the number of your answer." : null}
              </p>
            )}
            {view && !taken ? (
              <Side>
                <Button
                  variant={given && !choices.some(({ id }) => id === given.choiceId) && given.choiceId !== "off" ? "secondary" : "quiet"}
                  size="sm"
                  icon={<Search className="size-3.5" />}
                  onClick={() => setSearching(true)}
                >
                  Another item
                  <KeyHint keys="s" />
                </Button>
                <Button
                  variant={given?.choiceId === "off" ? "secondary" : "quiet"}
                  size="sm"
                  aria-pressed={given?.choiceId === "off" || undefined}
                  icon={<X className="size-3.5" />}
                  onClick={() => commit(leaveItOff)}
                >
                  Leave it off
                  <KeyHint keys="x" />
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
