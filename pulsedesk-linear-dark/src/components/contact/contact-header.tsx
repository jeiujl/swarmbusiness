"use client";

import {
  CalendarPlus,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Copy,
  Ellipsis,
  MessageSquareOff,
  Phone,
  StickyNote,
} from "lucide-react";
import type { ReactNode, RefObject } from "react";
import { Tags } from "@/components/contacts/tags";
import {
  kindLabel,
  LeadValue,
  type Neighbours,
  ResponseTime,
  StageIcon,
  StageMenu,
  undoable,
} from "@/components/lead";
import {
  Badge,
  Button,
  IconButton,
  Menu,
  MenuContent,
  MenuItem,
  MenuLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
  toast,
} from "@/components/ui";
import { useFill, useLeadEvents, usePulse, useUi, useVertical } from "@/lib/store";
import { CONTACT_KINDS, type ContactKind, type Lead, type StageKey } from "@/lib/types";
import { cn } from "@/lib/utils";
import { copyText } from "./copy-text";
import { reachOf } from "./reach";

export interface ContactActions {
  back: () => void;
  move: (stage: StageKey) => void;
  book: () => void;
  call: () => void;
  note: () => void;
  /** Opens the contact before or after this one. */
  open: (leadId: string) => void;
}

function changeKind(lead: Lead, kind: ContactKind, label: string): void {
  if (kind === lead.kind) return;
  const undo = undoable(lead.id, () => usePulse.getState().setKind(lead.id, kind));
  toast({
    title: `Marked as ${label.charAt(0).toLowerCase()}${label.slice(1)}`,
    description: lead.name,
    action: { label: "Undo", onClick: undo },
  });
}

function StageButton({
  lead,
  onMove,
  className,
}: {
  lead: Lead;
  onMove: (stage: StageKey) => void;
  className?: string;
}) {
  const { stageLabels } = useVertical();
  const label = stageLabels[lead.stage];
  return (
    <StageMenu stage={lead.stage} onPick={onMove} align="start">
      <Button aria-label={`Stage: ${label}. Change`} data-testid="contact-stage" className={className}>
        <StageIcon stage={lead.stage} />
        <span className="min-w-0 truncate">{label}</span>
        <ChevronDown aria-hidden className="size-3.5 shrink-0 text-ink-3" strokeWidth={1.75} />
      </Button>
    </StageMenu>
  );
}

function MoreMenu({ lead, children }: { lead: Lead; children?: ReactNode }) {
  const { lexicon } = useVertical();
  const labels = Object.fromEntries(CONTACT_KINDS.map((kind) => [kind, kindLabel(kind, lexicon)]));
  return (
    <Menu>
      <MenuTrigger asChild>
        <IconButton icon={Ellipsis} label="More" />
      </MenuTrigger>
      <MenuContent align="end">
        {children}
        <MenuLabel>This is</MenuLabel>
        <MenuRadioGroup
          value={lead.kind}
          onValueChange={(kind) => changeKind(lead, kind as ContactKind, labels[kind])}
        >
          {CONTACT_KINDS.map((kind) => (
            <MenuRadioItem key={kind} value={kind}>
              {labels[kind]}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}

function Name({ lead, className }: { lead: Lead; className?: string }) {
  const { lexicon } = useVertical();
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
      <h1 className={cn("min-w-0 font-semibold wrap-break-word", className)}>{lead.name}</h1>
      {lead.kind !== "lead" && <Badge>{kindLabel(lead.kind, lexicon)}</Badge>}
      <Tags tags={lead.tags} />
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-ink-3">{label}</dt>
      <dd className="flex min-h-5 min-w-0 flex-wrap items-baseline gap-x-2">{children}</dd>
    </div>
  );
}

/** Who they are and how to reach them, in one place on every size. */
export function ContactFacts({ lead, className }: { lead: Lead; className?: string }) {
  const { lexicon } = useVertical();
  const events = useLeadEvents(lead.id);
  const fill = useFill();
  const reach = reachOf(lead, events);
  return (
    <dl className={className}>
      <Fact label="Phone">
        <button
          type="button"
          onClick={() => copyText(lead.phone, "Number")}
          className="group -my-1 inline-flex items-center gap-1.5 rounded-sm py-1 pointer-coarse:-my-2.5 pointer-coarse:py-2.5"
        >
          <span className="num">{lead.phone}</span>
          <Copy
            aria-hidden
            className="size-3.5 text-ink-3 group-hover:text-ink"
            strokeWidth={1.75}
          />
          <span className="sr-only">Copy the number</span>
        </button>
      </Fact>
      {lead.company && <Fact label="Company">{fill(lead.company, lead)}</Fact>}
      <Fact label="City">{lead.city}</Fact>
      {(lead.kind === "lead" || lead.value > 0) && (
        <Fact label={lexicon.valueLabel}>
          <LeadValue lead={lead} className="flex-row flex-wrap items-baseline gap-x-2 [&>:last-child:not(:first-child)]:w-auto" />
        </Fact>
      )}
      <Fact label="First reply">
        <ResponseTime lead={lead} />
      </Fact>
      <Fact label="Texting">
        <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
          {!reach.canText && (
            <MessageSquareOff
              aria-hidden
              className="size-3.5 shrink-0 translate-y-0.5 text-ink-2"
              strokeWidth={1.75}
            />
          )}
          {reach.label}
        </span>
        <span className="text-ink-3">{reach.reason}</span>
      </Fact>
    </dl>
  );
}

interface HeaderProps {
  lead: Lead;
  neighbours: Neighbours;
  actions: ContactActions;
  /** Gets the focus back when the call is over. */
  callButton: RefObject<HTMLButtonElement | null>;
}

export function WideHeader({ lead, neighbours, actions, callButton }: HeaderProps) {
  const { lexicon } = useVertical();
  const fill = useFill();
  /* The keys belong to the presenter during a pitch, so the buttons do not promise them. */
  const hasKeys = useUi((state) => !state.presenting);
  const { position, count, previous, next } = neighbours;
  return (
    <header className="flex gap-2 border-b py-4 pr-6 pl-3">
      <IconButton
        icon={ChevronLeft}
        label="Back"
        hotkey="esc"
        onClick={actions.back}
        className="-mt-0.5"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        {/* As wide as the name. When that leaves no room for the buttons, they get their own row. */}
        <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
          <div className="max-w-full min-w-56 grow">
            <Name lead={lead} className="text-xl" />
            <p className="mt-0.5 w-0 min-w-full text-base text-pretty text-ink-2">
              <span className="block max-w-[80ch]">{fill(lead.need, lead)}</span>
            </p>
          </div>
          <div data-present="hide" className="flex h-8 items-center text-xs text-ink-3">
            <span className="mr-1 tabular-nums">
              {position} of {count}
            </span>
            <IconButton
              icon={ChevronUp}
              label="Previous contact"
              hotkey="k"
              size="sm"
              disabled={!previous}
              onClick={() => previous && actions.open(previous)}
            />
            <IconButton
              icon={ChevronDown}
              label="Next contact"
              hotkey="j"
              size="sm"
              disabled={!next}
              onClick={() => next && actions.open(next)}
            />
          </div>
          <div className="flex items-center gap-2">
            {lead.kind === "lead" && <StageButton lead={lead} onMove={actions.move} />}
            <Button icon={CalendarPlus} hotkey={hasKeys ? "b" : undefined} onClick={actions.book}>
              {`Book ${lexicon.booking}`}
            </Button>
            <Button
              ref={callButton}
              icon={Phone}
              hotkey={hasKeys ? "c" : undefined}
              onClick={actions.call}
            >
              Call
            </Button>
            <Button icon={StickyNote} hotkey={hasKeys ? "n" : undefined} onClick={actions.note}>
              Add note
            </Button>
            <MoreMenu lead={lead} />
          </div>
        </div>
        <ContactFacts lead={lead} className="flex flex-wrap gap-x-8 gap-y-2" />
      </div>
    </header>
  );
}

/** The same person on a phone: who and what, then what a thumb needs next. */
export function PhoneHeader({ lead, neighbours, actions, callButton }: HeaderProps) {
  const { lexicon } = useVertical();
  const fill = useFill();
  const { previous, next } = neighbours;
  return (
    <header className="flex flex-col gap-3 px-4 pt-2 pb-3 md:px-6">
      <div className="flex items-start gap-1">
        <IconButton icon={ChevronLeft} label="Back" onClick={actions.back} className="-ml-2.5" />
        <div className="min-w-0 flex-1 pt-1.5">
          <Name lead={lead} className="text-lg" />
          <p className="mt-0.5 text-base text-pretty text-ink-2">{fill(lead.need, lead)}</p>
        </div>
        <MoreMenu lead={lead}>
          <MenuItem icon={StickyNote} onSelect={actions.note}>
            Add note
          </MenuItem>
          <MenuItem
            icon={ChevronUp}
            disabled={!previous}
            onSelect={() => previous && actions.open(previous)}
          >
            Previous contact
          </MenuItem>
          <MenuItem icon={ChevronDown} disabled={!next} onSelect={() => next && actions.open(next)}>
            Next contact
          </MenuItem>
          <MenuSeparator />
        </MoreMenu>
      </div>
      <div className="flex gap-2">
        {lead.kind === "lead" && (
          <StageButton
            lead={lead}
            onMove={actions.move}
            className="min-w-0 shrink max-md:flex-1 [&>span]:flex-1 [&>span]:text-left"
          />
        )}
        <Button
          ref={callButton}
          icon={Phone}
          onClick={actions.call}
          className={cn(lead.kind !== "lead" && "flex-1")}
        >
          Call
        </Button>
        <Button
          icon={CalendarPlus}
          onClick={actions.book}
          aria-label={`Book ${lexicon.booking}`}
          className={cn(lead.kind !== "lead" && "flex-1")}
        >
          Book
        </Button>
      </div>
    </header>
  );
}
