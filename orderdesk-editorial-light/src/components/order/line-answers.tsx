import { plural } from "@/lib/format";
import { useDesk } from "@/lib/store";
import { dropLine, undoRepeat } from "./actions";
import { QuietLine, TextButton } from "./issue-frame";
import { notesOn, questionsOn, settledOn, type LineView, type OpenQuestion, type Settled } from "./line-view";
import { CheckQuestion, MatchQuestion, NoMatchQuestion, QuantityQuestion } from "./question-match";
import { PriceQuestion, WaitingQuestion } from "./question-price";
import { StockQuestion } from "./question-stock";
import { TakenBackQuestion } from "./question-taken-back";

function Question({ view, question: { kind, issue } }: { view: LineView; question: OpenQuestion }) {
  switch (kind) {
    case "taken-back":
      return <TakenBackQuestion view={view} />;
    case "no-match":
      return <NoMatchQuestion view={view} issue={issue} />;
    case "match":
      return <MatchQuestion view={view} issue={issue} />;
    case "quantity":
      return <QuantityQuestion view={view} issue={issue} />;
    case "check":
      return <CheckQuestion view={view} issue={issue} />;
    case "stock":
      return <StockQuestion view={view} issue={issue} />;
    case "price":
      return <PriceQuestion view={view} issue={issue} />;
    case "waiting":
      return <WaitingQuestion view={view} />;
  }
}

const UNDO: Record<Settled["id"], string> = {
  words: "keeping it",
  item: "the item",
  quantity: "the quantity",
  stock: "late delivery",
  price: "the price",
};

/** Who put the line on the order, and the way to take it off again. */
function AddedBy({ view, locked }: { view: LineView; locked: boolean }) {
  const { read, n } = view;
  return (
    <QuietLine
      kind="settled"
      action={
        locked ? null : (
          <TextButton label={`Undo adding line ${n}`} onClick={() => dropLine(view)}>
            Undo
          </TextButton>
        )
      }
    >
      {read.match?.evidence[0] ?? "Added by hand"}.
    </QuietLine>
  );
}

/** Under "same as last time" once it is answered. The lines that came of it follow. */
function Repeats({ view, locked }: { view: LineView; locked: boolean }) {
  const { repeats, n } = view;
  return (
    <QuietLine
      kind="settled"
      action={
        locked ? null : (
          <TextButton label={`Undo the answer to line ${n}`} onClick={() => undoRepeat(view)}>
            Undo
          </TextButton>
        )
      }
    >
      {plural(repeats!.lineIds.length, "line")} from that order, at today&apos;s prices.
    </QuietLine>
  );
}

/** Under a line: what was settled, what to know, and what still needs an answer. */
export function LineAnswers({ view, stage, locked }: { view: LineView; stage: number; locked: boolean }) {
  const { docId, line, n } = view;
  // Stock questions open while the stand-ins are being found, the others with the prices.
  const questions = locked ? [] : questionsOn(view).filter(({ kind }) => stage >= (kind === "stock" ? 3 : 4));
  return (
    <>
      {view.added && !view.added.from ? <AddedBy view={view} locked={locked} /> : null}
      {view.repeats ? <Repeats view={view} locked={locked} /> : null}
      {settledOn(view).map(({ id, text, undo }) => (
        <QuietLine
          key={id}
          kind="settled"
          action={
            locked || !undo ? null : (
              <TextButton
                label={`Undo ${UNDO[id]} on line ${n}`}
                onClick={() => useDesk.getState().decide(docId, line.id, undo)}
              >
                Undo
              </TextButton>
            )
          }
        >
          {text}
        </QuietLine>
      ))}
      {stage >= 1
        ? notesOn(view).map((issue) => (
            <QuietLine key={issue.message} kind="note">
              {issue.message}
            </QuietLine>
          ))
        : null}
      {questions.map((question) => (
        <Question key={question.kind} view={view} question={question} />
      ))}
    </>
  );
}
