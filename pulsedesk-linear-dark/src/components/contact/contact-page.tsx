"use client";

import { useRouter } from "next/navigation";
import { type KeyboardEvent, type MouseEvent, useEffect, useMemo, useRef, useState } from "react";
import { LostReasonDialog, useNeighbours, useStageMoves } from "@/components/lead";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui";
import { useMediaQuery } from "@/lib/hooks";
import { useHotkeys } from "@/lib/hotkeys";
import { type PaletteCommand, usePaletteCommands } from "@/lib/palette";
import { ROUTES } from "@/lib/routes";
import { useLeads, usePulse, useUi, useVertical } from "@/lib/store";
import { type Appointment, type Lead, STAGE_KEYS } from "@/lib/types";
import { cn } from "@/lib/utils";
import { BookDialog } from "./book-dialog";
import { CallBar } from "./call-bar";
import { type ContactActions, ContactFacts, PhoneHeader, WideHeader } from "./contact-header";
import { ConversationPane } from "./conversation-pane";
import { DetailsSection } from "./details-section";
import { FollowUpSection } from "./follow-up-section";
import { HistoryPane } from "./history-pane";
import { LearnedSection } from "./learned-section";
import { NotesSection } from "./notes-section";
import { Notices } from "./notices";
import { QuoteSection } from "./quote-section";
import { ResponseSection } from "./response-section";
import { NextVisitSection, PastVisitsSection } from "./visits-section";

type Tab = "messages" | "details" | "history";

/** Back to where they came from, as long as that was a page of ours. */
function useGoBack(): () => void {
  const router = useRouter();
  return () => {
    const { navigation } = window as { navigation?: { canGoBack: boolean } };
    if (navigation?.canGoBack) router.back();
    else router.push(ROUTES.contacts);
  };
}

/** Radix focuses a tab by script, which would draw the keyboard ring under a mouse or a thumb. */
const focusQuietly = ({ currentTarget }: MouseEvent<HTMLElement>) =>
  currentTarget.focus({ focusVisible: false });

/** Esc leaves a field, and what was typed stays. The page's keys work again after that. */
function leaveField(event: KeyboardEvent): void {
  if (event.key !== "Escape" || event.defaultPrevented) return;
  if (!(event.target instanceof HTMLElement) || !event.target.matches("input, textarea")) return;
  event.preventDefault();
  event.target.blur();
}

export function ContactPage({ lead }: { lead: Lead }) {
  const router = useRouter();
  const goBack = useGoBack();
  const { lexicon, stageLabels } = useVertical();
  const neighbours = useNeighbours(lead.id, useLeads());
  const presenting = useUi((state) => state.presenting);
  const markRead = usePulse((state) => state.markRead);
  const isWide = useMediaQuery("(min-width: 70rem)");

  const [tab, setTab] = useState<Tab>("messages");
  /** A new visit, or the one being moved. */
  const [booking, setBooking] = useState<{ visit?: Appointment } | null>(null);
  const [callStartedAt, setCallStartedAt] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const { losing, move, confirmLost, cancelLost } = useStageMoves();
  const answerBox = useRef<HTMLTextAreaElement>(null);
  const noteBox = useRef<HTMLTextAreaElement>(null);
  const callButton = useRef<HTMLButtonElement>(null);

  /* Details sit beside the messages when there is room, so there is no such tab. */
  const shown: Tab = isWide && tab === "details" ? "messages" : tab;
  useEffect(() => {
    if (shown === "messages" && lead.unread > 0) markRead(lead.id);
  }, [shown, lead.unread, lead.id, markRead]);

  /** The field may only exist once its tab is showing. */
  const focusIn = (next: Tab, field: typeof answerBox) => {
    setTab(next);
    setTimeout(() => field.current?.focus());
  };
  const actions: ContactActions = {
    back: goBack,
    move: (stage) => move(lead.id, stage),
    book: () => setBooking({}),
    call: () => setCallStartedAt((startedAt) => startedAt ?? Date.now()),
    note: () => focusIn("details", noteBox),
    open: (leadId) => router.replace(ROUTES.contact(leadId)),
  };
  const endCall = () => {
    setCallStartedAt(null);
    callButton.current?.focus();
  };
  const step = (by: 1 | -1) => {
    const stage = STAGE_KEYS[STAGE_KEYS.indexOf(lead.stage) + by];
    if (stage && lead.kind === "lead") actions.move(stage);
  };

  useHotkeys(
    {
      j: () => neighbours.next && actions.open(neighbours.next),
      k: () => neighbours.previous && actions.open(neighbours.previous),
      r: () => focusIn("messages", answerBox),
      n: actions.note,
      c: actions.call,
      b: actions.book,
      "[": () => step(-1),
      "]": () => step(1),
      escape: actions.back,
    },
    {
      group: "Contact",
      enabled: !presenting,
      labels: {
        j: "Next contact",
        k: "Previous contact",
        r: "Reply",
        n: "Add a note",
        c: "Call",
        b: `Book ${lexicon.booking}`,
        "[": "Move back a stage",
        "]": "Move forward a stage",
        escape: "Back",
      },
    },
  );

  usePaletteCommands(
    useMemo<PaletteCommand[]>(() => {
      if (lead.kind !== "lead") return [];
      return STAGE_KEYS.filter((stage) => stage !== lead.stage).map((stage) => ({
        id: `move-${stage}`,
        title: `Move ${lead.name} to ${stageLabels[stage]}`,
        keywords: ["stage", "board"],
        run: () => move(lead.id, stage),
      }));
    }, [lead.id, lead.kind, lead.name, lead.stage, stageLabels, move]),
  );

  const details = (
    <>
      <NextVisitSection lead={lead} onMove={(visit) => setBooking({ visit })} />
      <LearnedSection lead={lead} />
      <NotesSection lead={lead} draft={note} setDraft={setNote} inputRef={noteBox} />
      <QuoteSection lead={lead} />
      <PastVisitsSection lead={lead} />
      <FollowUpSection lead={lead} />
      <ResponseSection lead={lead} />
      <DetailsSection lead={lead} />
    </>
  );
  const Header = isWide ? WideHeader : PhoneHeader;
  const isFixed = isWide || shown === "messages";
  return (
    <div
      onKeyDown={leaveField}
      className={cn(
        "flex flex-col",
        // Fills the window: the thread scrolls inside it and the answer box stays in reach.
        isFixed && presenting && "h-[calc(100dvh-var(--dock-h))] min-h-96",
        isFixed && !presenting && "h-[calc(100dvh-3rem-var(--dock-h))]",
        isFixed && !presenting && (isWide ? "min-h-[34rem]" : "min-h-[30rem]"),
      )}
    >
      <Header lead={lead} neighbours={neighbours} actions={actions} callButton={callButton} />
      {callStartedAt !== null && (
        <CallBar lead={lead} startedAt={callStartedAt} onClose={endCall} />
      )}
      <Notices lead={lead} onBook={actions.book} />
      <div className={cn("flex min-h-0 flex-1", !isFixed && "min-h-dvh")}>
        <Tabs
          value={shown}
          onValueChange={(next) => setTab(next as Tab)}
          className="flex min-w-0 flex-1 flex-col"
        >
          <TabsList
            aria-label={lead.name}
            className="shrink-0 bg-canvas px-4 max-[70rem]:sticky max-[70rem]:top-12 max-[70rem]:z-10 md:px-6"
          >
            <TabsTrigger value="messages" onMouseDown={focusQuietly}>
              {isWide ? "Conversation" : "Messages"}
            </TabsTrigger>
            {!isWide && (
              <TabsTrigger value="details" onMouseDown={focusQuietly}>
                Details
              </TabsTrigger>
            )}
            <TabsTrigger value="history" onMouseDown={focusQuietly}>
              {isWide ? "Full history" : "History"}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="messages" className="flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden">
            <ConversationPane lead={lead} inputRef={answerBox} />
          </TabsContent>
          <TabsContent
            value="history"
            className="min-h-0 flex-1 px-4 py-4 data-[state=inactive]:hidden md:px-6 min-[70rem]:overflow-y-auto"
          >
            <div className="mx-auto max-w-4xl">
              <HistoryPane lead={lead} />
            </div>
          </TabsContent>
          {!isWide && (
            <TabsContent value="details" className="data-[state=inactive]:hidden">
              <ContactFacts lead={lead} className="grid grid-cols-2 gap-x-6 gap-y-3 border-b px-4 py-4 sm:grid-cols-3 md:px-6 [&>:last-child]:col-span-full" />
              <div className="divide-y">{details}</div>
            </TabsContent>
          )}
        </Tabs>
        {isWide && (
          <aside
            aria-label="What we know"
            className="w-92 shrink-0 divide-y overflow-y-auto overscroll-contain border-l"
          >
            {details}
          </aside>
        )}
      </div>
      <BookDialog
        lead={lead}
        visit={booking?.visit}
        open={booking !== null}
        onOpenChange={(open) => !open && setBooking(null)}
      />
      <LostReasonDialog
        lead={losing ? lead : undefined}
        onPick={confirmLost}
        onCancel={cancelLost}
      />
    </div>
  );
}
