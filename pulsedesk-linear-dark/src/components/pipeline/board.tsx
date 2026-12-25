"use client";

import {
  type CollisionDetection,
  DndContext,
  type DragEndEvent,
  type DragMoveEvent,
  DragOverlay,
  type DragStartEvent,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { useRouter } from "next/navigation";
import {
  type KeyboardEvent,
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { LostReasonDialog, useStageMoves } from "@/components/lead";
import { useHotkeys } from "@/lib/hotkeys";
import { useReducedMotion } from "@/lib/hooks";
import { type PaletteCommand, usePaletteCommands } from "@/lib/palette";
import { ROUTES } from "@/lib/routes";
import { type BoardPosition, useUi, useVertical } from "@/lib/store";
import { STAGE_KEYS, type StageKey } from "@/lib/types";
import { cn } from "@/lib/utils";
import { type Direction, firstCard, neighbour, positionOf, stageBeside, withMove } from "./board-order";
import { cardFrame, LeadCardContent } from "./lead-card";
import type { BoardProps } from "./pipeline-view";
import { nearestSlot, slotTops } from "./slots";
import { StageColumn } from "./stage-column";
import { directionOf, useCardCarry } from "./use-card-carry";

interface Held {
  leadId: string;
  height: number;
  from: BoardPosition;
  to: BoardPosition;
  gapTop: number;
}

const samePlace = (a: BoardPosition, b: BoardPosition) => a.stage === b.stage && a.index === b.index;

/** The column whose middle is nearest to the middle of the card in the hand. */
const nearestColumn: CollisionDetection = ({
  collisionRect,
  droppableContainers,
  droppableRects,
}) => {
  const middle = collisionRect.left + collisionRect.width / 2;
  return droppableContainers
    .flatMap((container) => {
      const rect = droppableRects.get(container.id);
      if (!rect) return [];
      const value = Math.abs(rect.left + rect.width / 2 - middle);
      return [{ id: container.id, data: { droppableContainer: container, value } }];
    })
    .sort((a, b) => a.data.value - b.data.value);
};

/** Reads the slots off the page, so scrolling and card heights are always current. */
function placeUnder(
  root: HTMLElement | null,
  { active, collisions }: DragMoveEvent | DragEndEvent,
): { to: BoardPosition; gapTop: number } | null {
  const card = active.rect.current.translated;
  const stage = collisions?.[0]?.id as StageKey | undefined;
  const list = root?.querySelector<HTMLElement>(`[data-stage-list="${stage}"]`);
  if (!card || !stage || !list) return null;
  const heights = [...list.querySelectorAll<HTMLElement>("[data-card]")]
    .filter((node) => node.dataset.card !== active.id)
    .map((node) => node.offsetHeight);
  const tops = slotTops(
    list.getBoundingClientRect().top,
    heights,
    parseFloat(getComputedStyle(list).rowGap),
  );
  const index = nearestSlot(tops, card.top);
  return { to: { stage, index }, gapTop: tops[index] - tops[0] };
}

/** A drag that started on a link ends in a click on it. That click is not a visit. */
function ignoreNextClick(): void {
  const swallow = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
  };
  window.addEventListener("click", swallow, { capture: true });
  setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), 50);
}

function cardNode(root: HTMLElement | null, leadId: string): HTMLElement | null {
  return root?.querySelector<HTMLElement>(`[data-lead-id="${CSS.escape(leadId)}"]`) ?? null;
}

/** All six stages side by side. */
export function Board({ workspace, totals, visits, freshId }: BoardProps) {
  const router = useRouter();
  const { stageLabels } = useVertical();
  const { leads, board: saved } = workspace;
  const presenting = useUi((state) => state.presenting);
  const reducedMotion = useReducedMotion();
  const instructions = useId();

  const root = useRef<HTMLDivElement>(null);
  /** The card Tab stops at. A new object each time, so asking again brings focus back again. */
  const [current, setCurrent] = useState<{ leadId: string; takesFocus: boolean } | null>(
    freshId ? { leadId: freshId, takesFocus: false } : null,
  );
  const [held, setHeld] = useState<Held | null>(null);

  /** Focus goes along with a card, even when it turns up in another column. */
  const follow = useCallback((leadId: string) => setCurrent({ leadId, takesFocus: true }), []);
  const moves = useStageMoves(follow);
  const { losing, move } = moves;

  const carry = useCardCarry({
    board: saved,
    nameOf: (leadId) => leads[leadId]?.name ?? "This lead",
    stageLabels,
    onStep: follow,
    onDrop: (leadId, to) => move(leadId, to.stage, to.index),
  });
  const { carried } = carry;

  const board = useMemo(() => {
    if (losing) return withMove(saved, losing.leadId, { stage: "lost", index: losing.index });
    return carried ? withMove(saved, carried.leadId, carried.to) : saved;
  }, [saved, losing, carried]);
  const reachable =
    current && positionOf(board, current.leadId) ? current.leadId : firstCard(board);

  useLayoutEffect(() => {
    const card = current && cardNode(root.current, current.leadId);
    if (current?.takesFocus) card?.focus({ preventScroll: true });
    card?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [current]);

  const focused = () => {
    const card = document.activeElement?.closest<HTMLElement>("[data-lead-id]");
    return root.current?.contains(card ?? null) ? (card?.dataset.leadId ?? null) : null;
  };
  /** The first press lands on the board, the ones after it move. */
  const walk = (direction: Direction) => {
    const from = focused();
    const next = from ? neighbour(board, from, direction) : reachable;
    if (next) follow(next);
  };
  const moveFocused = (step: 1 | -1) => {
    const leadId = focused();
    if (!leadId) {
      if (reachable) follow(reachable);
      return;
    }
    const from = positionOf(saved, leadId);
    const to = from && stageBeside(from.stage, step);
    if (to) move(leadId, to);
  };

  useHotkeys(
    {
      j: () => walk("down"),
      k: () => walk("up"),
      h: () => walk("left"),
      l: () => walk("right"),
      "[": () => moveFocused(-1),
      "]": () => moveFocused(1),
      o: () => {
        const leadId = focused();
        if (leadId) router.push(ROUTES.contact(leadId));
      },
    },
    {
      group: "Pipeline",
      enabled: !presenting,
      labels: {
        j: "Next lead",
        k: "Previous lead",
        h: "Column to the left",
        l: "Column to the right",
        "[": "Move back a stage",
        "]": "Move forward a stage",
        o: "Open the lead",
        space: "Pick up, then arrows and space to place",
      },
    },
  );

  const reached = reachable ? leads[reachable] : undefined;
  usePaletteCommands(
    useMemo<PaletteCommand[]>(() => {
      if (!reached) return [];
      return STAGE_KEYS.filter((stage) => stage !== reached.stage).map((stage) => ({
        id: `move-${stage}`,
        title: `Move ${reached.name} to ${stageLabels[stage]}`,
        keywords: ["stage", "board"],
        run: () => move(reached.id, stage),
      }));
    }, [reached, stageLabels, move]),
  );

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (presenting || event.ctrlKey || event.metaKey || event.altKey) return;
    const leadId = (event.target as HTMLElement).closest<HTMLElement>("[data-lead-id]")?.dataset.leadId;
    if (!leadId) return;
    const direction = directionOf(event.key);
    if (!carry.onKey(event, leadId)) {
      if (!direction) return;
      walk(direction);
    }
    event.preventDefault();
  };

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
  );

  const onDragStart = ({ active }: DragStartEvent) => {
    const leadId = String(active.id);
    const card = cardNode(root.current, leadId)?.closest<HTMLElement>("[data-card]");
    const from = positionOf(saved, leadId);
    if (!card || !from) return;
    setHeld({ leadId, height: card.offsetHeight, from, to: from, gapTop: card.offsetTop });
  };
  const onDragMove = (event: DragMoveEvent) => {
    const place = placeUnder(root.current, event);
    if (!place) return;
    setHeld((last) => (last && !samePlace(last.to, place.to) ? { ...last, ...place } : last));
  };
  const endDrag = (event?: DragEndEvent) => {
    ignoreNextClick();
    setHeld(null);
    const place = event && placeUnder(root.current, event);
    if (!held || !place || samePlace(place.to, held.from)) return;
    move(held.leadId, place.to.stage, place.to.index);
  };

  const heldLead = held ? leads[held.leadId] : undefined;
  const nameOf = (id: string | number) => leads[id]?.name ?? "This lead";
  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={nearestColumn}
        autoScroll={{ threshold: { x: 0.08, y: 0.14 }, acceleration: 14 }}
        accessibility={{
          announcements: {
            onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}.`,
            onDragOver: ({ over }) => (over ? `Over ${stageLabels[over.id as StageKey]}.` : undefined),
            onDragEnd: ({ active }) => `Put down ${nameOf(active.id)}.`,
            onDragCancel: ({ active }) => `${nameOf(active.id)} is back where it was.`,
          },
        }}
        onDragStart={onDragStart}
        onDragMove={onDragMove}
        onDragEnd={endDrag}
        onDragCancel={() => endDrag()}
      >
        <div
          ref={root}
          onKeyDown={onKeyDown}
          className="-mx-1 grid min-h-0 flex-1 grid-cols-[repeat(6,minmax(10rem,1fr))] grid-rows-[minmax(0,1fr)] gap-1.5 overflow-x-auto pointer-coarse:grid-cols-[repeat(6,minmax(13rem,1fr))]"
        >
          {STAGE_KEYS.map((stage) => {
            const isSource = held?.from.stage === stage;
            const isTarget = held?.to.stage === stage;
            return (
              <StageColumn
                key={stage}
                stage={stage}
                leads={board[stage].flatMap((id) => leads[id] ?? [])}
                total={totals[stage]}
                visits={visits}
                held={
                  held && {
                    leadId: held.leadId,
                    height: held.height,
                    heldIndex: isSource ? held.from.index : null,
                    gapIndex: isTarget ? held.to.index : null,
                    gapTop: held.gapTop,
                  }
                }
                carriedId={carried?.leadId ?? null}
                currentId={reachable}
                freshId={freshId}
                fadeOthers={presenting && freshId !== null}
                describedBy={instructions}
                onMove={move}
              />
            );
          })}
        </div>
        <DragOverlay
          zIndex={40}
          dropAnimation={
            reducedMotion ? null : { duration: 160, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" }
          }
        >
          {held && heldLead && (
            <div className={cn(cardFrame(false), "cursor-grabbing border-line-strong bg-raised shadow-pop")}>
              <LeadCardContent
                lead={heldLead}
                visitAt={visits.get(held.leadId) ?? null}
                isFresh={held.leadId === freshId}
                nameClassName="pointer-coarse:pr-8"
              />
            </div>
          )}
        </DragOverlay>
      </DndContext>
      <p id={instructions} hidden>
        Press space to pick up, or [ and ] to move a stage.
      </p>
      <p role="status" aria-live="assertive" className="sr-only">
        {carry.spoken}
      </p>
      <LostReasonDialog
        lead={losing ? leads[losing.leadId] : undefined}
        onPick={moves.confirmLost}
        onCancel={moves.cancelLost}
      />
    </>
  );
}
