"use client";

import { Ellipsis, Pause, Play, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { enroll, removeFrom, setOnHold } from "@/components/sequences/enrollment-actions";
import { standing } from "@/components/sequences/sequence-words";
import { sequenceHref } from "@/components/sequences/use-open-sequence";
import {
  Button,
  IconButton,
  Menu,
  MenuContent,
  MenuItem,
  MenuLabel,
  MenuTrigger,
} from "@/components/ui";
import { useNow } from "@/lib/hooks";
import { useWorkspace } from "@/lib/store";
import type { Lead, Sequence } from "@/lib/types";
import { Section } from "./section";

function AddToSequence({ lead, sequences }: { lead: Lead; sequences: Sequence[] }) {
  return (
    <Menu>
      <MenuTrigger asChild>
        <Button variant="ghost" size="sm" icon={Plus}>
          Add
        </Button>
      </MenuTrigger>
      <MenuContent align="end" className="w-72">
        <MenuLabel>Follow up with</MenuLabel>
        {sequences.map((sequence) => (
          <MenuItem
            key={sequence.id}
            disabled={!sequence.active}
            onSelect={() => enroll(lead, sequence)}
            className="h-auto py-1.5"
          >
            {sequence.name}
            <span className="block truncate text-xs text-ink-3">
              {sequence.active ? sequence.trigger : "Turned off"}
            </span>
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );
}

/** What goes out by itself if they stay quiet, and the switch to hold it. */
export function FollowUpSection({ lead }: { lead: Lead }) {
  const { sequences } = useWorkspace();
  const now = useNow();
  const enrolled = lead.sequence;
  const sequence = sequences.find(({ id }) => id === enrolled?.sequenceId);

  if (lead.textConsent === "opted_out") {
    return (
      <Section title="Follow-up">
        <p className="text-ink-2">Nothing goes out. They asked for no more texts.</p>
      </Section>
    );
  }
  if (!enrolled || !sequence) {
    if (lead.kind === "other") return null;
    return (
      <Section title="Follow-up" actions={<AddToSequence lead={lead} sequences={sequences} />}>
        <p className="text-ink-3">Not in a sequence.</p>
      </Section>
    );
  }

  const isRunning = enrolled.status === "active";
  const isOver = enrolled.status === "replied" || enrolled.status === "finished";
  return (
    <Section
      title="Follow-up"
      actions={
        <>
          {isOver ? (
            <AddToSequence lead={lead} sequences={sequences} />
          ) : (
            <Button
              variant="ghost"
              size="sm"
              icon={isRunning ? Pause : Play}
              onClick={() => setOnHold(lead, isRunning)}
            >
              {isRunning ? "Pause" : "Resume"}
            </Button>
          )}
          <Menu>
            <MenuTrigger asChild>
              <IconButton icon={Ellipsis} label="More for this follow-up" size="sm" />
            </MenuTrigger>
            <MenuContent align="end">
              <MenuItem icon={Trash2} onSelect={() => removeFrom(lead, sequence)}>
                Remove from this sequence
              </MenuItem>
            </MenuContent>
          </Menu>
        </>
      }
    >
      <p>
        <Link
          href={sequenceHref(sequence.id, lead.id)}
          className="rounded-xs font-medium underline decoration-line-strong underline-offset-3 hover:decoration-ink-2"
        >
          {sequence.name}
        </Link>
      </p>
      <p className="text-pretty text-ink-2">
        {standing(sequence, enrolled, now)}
        {isRunning && sequence.active && " Stops if they reply."}
      </p>
    </Section>
  );
}
