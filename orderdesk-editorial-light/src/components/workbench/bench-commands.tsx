"use client";

import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  EyeOff,
  FastForward,
  FileCheck2,
  PackageX,
  PencilLine,
  Plus,
  Repeat2,
  Reply,
  RotateCcw,
  Truck,
  Undo2,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import {
  acceptLine,
  canReset,
  canSubstitute,
  leaveOff,
  nextStep,
  notCarried,
  picksOn,
  putBack,
  resetLine,
  reviseOrder,
  takeSubstitute,
} from "@/components/order/actions";
import { useFirstAnswer } from "@/components/order/answer";
import { mainStepLabel } from "@/components/order/answer-steps";
import { cannotAccept, hasWords, linesOf, type LineView } from "@/components/order/line-view";
import { setAsideWithUndo, startOverWithUndo } from "@/components/order/order-header";
import { somethingToAsk } from "@/components/order/reply";
import { useCommands, type Command } from "@/lib/commands";
import { useGoTo, useNeighbours } from "@/lib/inbox";
import { nextStepLabel } from "@/lib/labels";
import { STAGES, useDesk, useQuotes, type OpenOrder } from "@/lib/store";
import { editDetails, editLine, findSource, selectLine, startLine, writeBack } from "./bench";
import { copyText } from "./copy";

const ORDER = "This order";
const LINE = "This line";

/** Why nothing on the order can be changed right now. */
function whyLocked(open: OpenOrder, stage: number): string | undefined {
  if (stage < STAGES.length) return "Still reading";
  if (open.work.approved) return "The quote is filed. Revise it to change anything";
  return open.order.lines.length === 0 ? "There are no lines" : undefined;
}

/** A line that only their words took off is not off yet. */
const isOff = ({ line }: LineView) => line.removed && !line.leftOff;

/** Why there is nothing to say about who has the goods on a line. */
const whyOurs = (view: LineView): string | undefined =>
  view.line.removed ? "This line is left off" : hasWords(view) ? undefined : "It was put on as an item of ours";

function lineCommands(
  lines: LineView[],
  active: LineView | undefined,
  locked: string | undefined,
  picks: (() => void)[],
): Command[] {
  const at = active ? lines.indexOf(active) : -1;
  const go = (to: number) => {
    const next = lines[Math.max(0, Math.min(lines.length - 1, to))];
    if (next) selectLine(next.line.id, { focus: true });
  };
  const why = locked ?? (active ? undefined : "Pick a line first");
  const on = (run: (view: LineView) => void) => () => {
    if (active) run(active);
  };

  return [
    {
      id: "line.next",
      label: "Next line",
      group: LINE,
      keys: "j",
      also: ["arrowdown"],
      unlisted: true,
      disabled: lines.length === 0 ? "There are no lines" : undefined,
      run: () => go(at + 1),
    },
    {
      id: "line.previous",
      label: "Previous line",
      group: LINE,
      keys: "k",
      also: ["arrowup"],
      unlisted: true,
      disabled: lines.length === 0 ? "There are no lines" : undefined,
      run: () => go(at < 0 ? 0 : at - 1),
    },
    {
      id: "line.accept",
      label: active?.line.leftOff ? `Leave off line ${active.n}, as they wrote` : active ? `Accept line ${active.n}` : "Accept the line",
      group: LINE,
      keys: "a",
      icon: Check,
      keywords: ["approve", "hold", "ok"],
      disabled:
        why ?? (active!.line.approved ? "Accepted already" : (cannotAccept(active!) ?? undefined)),
      run: on(acceptLine),
    },
    {
      id: "line.substitute",
      label: "Use the substitute",
      group: LINE,
      keys: "s",
      icon: Repeat2,
      keywords: ["replace", "swap", "stand-in"],
      disabled: why ?? (canSubstitute(active!) ? undefined : "No substitute is on offer for this line"),
      run: on(takeSubstitute),
    },
    {
      id: "line.edit",
      label: active ? `Edit line ${active.n}` : "Edit the line",
      group: LINE,
      keys: "e",
      icon: PencilLine,
      keywords: ["quantity", "price", "item", "change"],
      disabled: why ?? (active!.line.removed ? "This line is left off" : undefined),
      run: on(({ line }) => editLine(line.id, line.sku ? "qty" : "item")),
    },
    {
      id: "line.source",
      label: active ? `Find a source for line ${active.n}` : "Find a source",
      group: LINE,
      icon: Truck,
      keywords: ["vendor", "special order", "buy", "order in"],
      disabled: why ?? whyOurs(active!),
      run: on(({ line }) => findSource(line.id)),
    },
    {
      id: "line.notCarried",
      label: active ? `Say we don't carry line ${active.n}` : "Say we don't carry it",
      group: LINE,
      icon: PackageX,
      keywords: ["not stocked", "not ours", "no item", "unknown"],
      disabled: why ?? whyOurs(active!) ?? (active!.decision.notCarried ? "The quote says so already" : undefined),
      run: on(notCarried),
    },
    {
      id: "line.leaveOff",
      label: active && isOff(active) ? `Put back line ${active.n}` : "Leave the line off",
      group: LINE,
      keys: "x",
      icon: X,
      keywords: ["remove", "delete"],
      disabled: why,
      run: on((view) => (isOff(view) ? putBack(view) : leaveOff(view))),
    },
    {
      id: "line.undo",
      label: "Undo everything on the line",
      group: LINE,
      keys: "u",
      icon: Undo2,
      keywords: ["reset"],
      disabled: why ?? (canReset(active!) ? undefined : "Nothing on this line was changed"),
      run: on(resetLine),
    },
    ...[0, 1, 2, 3].map(
      (i): Command => ({
        id: `line.pick.${i + 1}`,
        label: `Pick answer ${i + 1}`,
        group: LINE,
        keys: String(i + 1),
        unlisted: true,
        disabled: why ?? (picks[i] ? undefined : "This line has nothing to pick from"),
        run: () => picks[i](),
      }),
    ),
  ];
}

/** Every key and palette entry of the workbench. Renders nothing. */
export function BenchCommands({ open, stage }: { open: OpenOrder; stage: number }) {
  const router = useRouter();
  const goTo = useGoTo();
  const activeLineId = useDesk((s) => s.activeLineId);
  const { previous, next } = useNeighbours(open.doc.id);
  const lines = useMemo(() => linesOf(open), [open]);
  const quotes = useQuotes();
  const locked = whyLocked(open, stage);
  const answered = useFirstAnswer(stage < STAGES.length ? null : open);

  useCommands(
    useMemo((): Command[] => {
      const { doc, order, readiness, work } = open;
      const running = stage < STAGES.length;
      const active = lines.find(({ line }) => line.id === activeLineId);
      return [
        {
          id: "order.approve",
          label: answered ? mainStepLabel(answered) : nextStepLabel(readiness, order),
          group: ORDER,
          keys: "mod+enter",
          icon: FileCheck2,
          keywords: ["approve", "file", "quote", "finish"],
          disabled: answered
            ? work.setAside
              ? "It is out of the queue"
              : undefined
            : (locked ??
              (readiness.kind === "empty"
                ? "There is nothing to quote"
                : readiness.kind === "waiting"
                  ? "A manager has to answer first"
                  : undefined)),
          run: () => nextStep(open),
        },
        {
          id: "order.skip",
          label: "Skip to the result",
          group: ORDER,
          keys: ".",
          icon: FastForward,
          disabled: running ? undefined : "The order is all here",
          run: () => useDesk.getState().skip(),
        },
        ...(work.approved
          ? [
              {
                id: "order.quote",
                label: "Open the quote",
                group: ORDER,
                icon: FileCheck2,
                run: () => router.push(`/quotes/${work.quoteId}`),
              },
              {
                id: "order.revise",
                label: "Revise the quote",
                group: ORDER,
                icon: PencilLine,
                keywords: ["change", "edit"],
                run: () => reviseOrder(doc.id),
              },
            ]
          : [
              {
                id: "order.addLine",
                label: "Add a line",
                group: ORDER,
                icon: Plus,
                keywords: ["missing", "missed", "item", "phone", "also"],
                disabled: running ? "Still reading" : undefined,
                run: () => startLine(),
              },
              {
                id: "order.details",
                label: "Edit details",
                group: ORDER,
                keys: "d",
                icon: Truck,
                keywords: ["delivery", "freight", "will call", "pickup", "courier", "rush", "need by", "date", "ship to", "address", "po", "job", "contact", "company"],
                disabled: running ? "Still reading" : undefined,
                run: () => editDetails(),
              },
              {
                id: "order.reply",
                label: "Write back with questions",
                group: ORDER,
                icon: Reply,
                keywords: ["reply", "ask", "email", "contractor", "customer"],
                disabled: running ? "Still reading" : somethingToAsk(lines) ? undefined : "Nothing is left to ask",
                run: writeBack,
              },
              {
                id: "order.restart",
                label: "Start over",
                group: ORDER,
                icon: RotateCcw,
                keywords: ["reset", "again", "read"],
                run: () => startOverWithUndo(doc.id),
              },
              {
                id: "order.aside",
                label: "Not a request",
                group: ORDER,
                icon: EyeOff,
                keywords: ["set aside", "spam", "archive"],
                disabled: work.setAside ? "Set aside already" : undefined,
                run: () => setAsideWithUndo(doc.id),
              },
            ]),
        {
          id: "order.previous",
          label: "Previous request",
          group: ORDER,
          keys: "[",
          icon: ArrowLeft,
          disabled: previous ? undefined : "This is the first one",
          run: () => previous && goTo(previous),
        },
        {
          id: "order.next",
          label: "Next request",
          group: ORDER,
          keys: "]",
          icon: ArrowRight,
          disabled: next ? undefined : "This is the last one",
          run: () => next && goTo(next),
        },
        {
          id: "order.copy",
          label: "Copy the request's text",
          group: ORDER,
          icon: Copy,
          run: () => copyText(doc.text),
        },
        ...lineCommands(lines, active, locked, active ? picksOn(active, open, quotes) : []),
      ];
    }, [open, stage, lines, activeLineId, quotes, locked, answered, previous, next, goTo, router]),
  );
  return null;
}
