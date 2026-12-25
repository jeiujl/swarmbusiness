"use client";

import { Repeat } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { EmptyState, Page, PageHeader } from "@/components/ui";
import { useMediaQuery, useNow } from "@/lib/hooks";
import { useHotkeys } from "@/lib/hotkeys";
import { useLeads, useUi, useVertical, useWorkspace } from "@/lib/store";
import { clamp } from "@/lib/utils";
import { rosterOf } from "./roster";
import { SequenceDetail } from "./sequence-detail";
import { SequenceList } from "./sequence-list";
import { useOpenSequence } from "./use-open-sequence";

const INTRO = "What goes out when nobody answers, and when it stops.";

export function SequencesView() {
  const vertical = useVertical();
  const { sequences } = useWorkspace();
  const leads = useLeads();
  const now = useNow();
  const isWide = useMediaQuery("(min-width: 70rem)");
  const presenting = useUi((state) => state.presenting);
  const { id, personId, show, enter, leave } = useOpenSequence();
  const list = useRef<HTMLUListElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const named = sequences.find((sequence) => sequence.id === id);
  const open = named ?? (isWide ? sequences[0] : undefined);
  const isAlone = !isWide && open !== undefined;

  const inside = useMemo(
    () =>
      new Map(
        sequences.map((sequence) => [
          sequence.id,
          rosterOf(leads, sequence, now).inside.length,
        ]),
      ),
    [sequences, leads, now],
  );

  /* On a phone the list and a sequence replace each other, so focus has to follow. */
  const wasAlone = useRef(isAlone);
  const lastOpen = useRef(open?.id);
  useEffect(() => {
    if (wasAlone.current !== isAlone && !isWide) {
      if (isAlone) heading.current?.focus({ preventScroll: true });
      else {
        const row = list.current?.querySelector<HTMLElement>(
          `[data-testid="sequence-${lastOpen.current}"] a`,
        );
        row?.focus();
      }
    }
    wasAlone.current = isAlone;
    if (open) lastOpen.current = open.id;
  }, [isAlone, isWide, open]);

  const walk = (step: number) => {
    const links = [...(list.current?.querySelectorAll<HTMLElement>("a") ?? [])];
    if (links.length === 0) return;
    const inFocus = links.findIndex((link) => link === document.activeElement);
    const at = isWide ? sequences.findIndex((sequence) => sequence.id === open?.id) : inFocus;
    const next = at === -1 ? 0 : clamp(at + step, 0, links.length - 1);
    if (isWide) show(sequences[next].id);
    if (!isWide || inFocus !== -1) links[next].focus();
    else links[next].scrollIntoView({ block: "nearest" });
  };
  useHotkeys(
    {
      j: () => walk(1),
      k: () => walk(-1),
      ...(isAlone && { escape: leave }),
    },
    {
      enabled: !presenting,
      group: "Sequences",
      labels: { j: "Next sequence", k: "Previous sequence", escape: "Back to all sequences" },
    },
  );

  if (sequences.length === 0) {
    return (
      <Page>
        <PageHeader title="Sequences" description={INTRO} />
        <EmptyState
          icon={Repeat}
          title="No sequences yet"
          body="A sequence texts, emails and reminds your team to call until somebody answers."
        />
      </Page>
    );
  }

  const detail = open && (
    <SequenceDetail
      key={`${vertical.id}/${open.id}`}
      sequence={open}
      firstShownId={personId}
      isPage={isAlone}
      headingRef={heading}
      onLeave={leave}
    />
  );
  const rows = (
    <SequenceList
      sequences={sequences}
      openId={isWide ? (open?.id ?? null) : null}
      insideOf={(sequenceId) => inside.get(sequenceId) ?? 0}
      onOpen={isWide ? show : enter}
      listRef={list}
    />
  );

  if (!isWide) {
    return isAlone ? (
      <Page>{detail}</Page>
    ) : (
      <Page className="px-0 md:px-0">
        <PageHeader title="Sequences" description={INTRO} className="px-4 md:px-5" />
        <div>{rows}</div>
      </Page>
    );
  }
  return (
    <div className="flex">
      <div
        className={
          presenting
            ? "sticky top-0 h-[calc(100dvh-var(--dock-h))] w-88 shrink-0 overflow-y-auto border-r"
            : "sticky top-12 h-[calc(100dvh-3rem-var(--dock-h))] w-88 shrink-0 overflow-y-auto border-r"
        }
      >
        <PageHeader title="Sequences" description={INTRO} className="px-5 pt-6 pb-5" />
        {rows}
      </div>
      <div className="min-w-0 flex-1 px-8 py-6">{detail}</div>
    </div>
  );
}
