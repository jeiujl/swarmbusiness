"use client";

import { Check, EyeOff } from "lucide-react";
import { Button, KeyHint, Quoted } from "@/components/ui";
import { allOf } from "@/lib/format";
import { useOrder } from "@/lib/store";
import { agreeTakenBack, keepTakenBack } from "./actions";
import { AskWriter } from "./ask-writer";
import { IssueFrame } from "./issue-frame";
import { takenBackOn, type LineView } from "./line-view";

/**
 * Their own words took the line off again. It is struck out until somebody says
 * yes to that. The same words can be about several lines, and then the first of
 * them asks for all.
 */
export function TakenBackQuestion({ view }: { view: LineView }) {
  const open = useOrder();
  const taken = open && takenBackOn(view.line, open.order.lines);
  if (!taken || taken.lineIds[0] !== view.line.id) return null;
  const { title, words, leavesNothing, lineIds } = taken;
  const many = lineIds.length > 1;
  return (
    <IssueFrame
      tone="ask"
      title={
        <>
          {title}
          {words ? (
            <>
              : <Quoted className="font-normal text-ink!">{words}</Quoted>
            </>
          ) : null}
        </>
      }
      actions={
        <>
          <Button
            size="sm"
            data-confirm
            icon={leavesNothing ? <EyeOff className="size-3.5" /> : <Check className="size-3.5" />}
            onClick={() => agreeTakenBack(view)}
          >
            {leavesNothing ? "Set the message aside" : many ? `Leave ${allOf(lineIds.length)} off` : "Leave it off"}
            <KeyHint keys="a" />
          </Button>
          <Button size="sm" variant="quiet" onClick={() => keepTakenBack(view)}>
            {many ? `Keep ${allOf(lineIds.length)}` : "Keep it"}
          </Button>
          <AskWriter n={view.n} />
        </>
      }
    />
  );
}
