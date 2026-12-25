"use client";

import { Copy } from "lucide-react";
import { useId, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { stageOf } from "@/lib/prospects";
import type { AgencyProfile, DayKey, Prospect, ProspectPatch } from "@/lib/types";
import { updateProspect } from "@/store";
import { copyText } from "./copy-text";
import { Section } from "./section";
import { CHANNEL_LABEL, composeMessage, draftFor, signatureFor, type DraftChannel } from "./drafts";
import { MessageSheet } from "./message-sheet";
import { saveStage } from "./save-stage";
import { SignatureFields } from "./signature-fields";
import { TextButton } from "./text-button";

const TITLE: Record<DraftChannel, string> = {
  phone: "What to say on the phone",
  email: "What to write in an email",
  text: "What to write in a text",
};

export interface MessageDraftProps {
  prospect: Prospect;
  patch: ProspectPatch;
  agency: AgencyProfile;
  today: DayKey;
}

/** What to say, ready to be changed, signed and copied. Nothing here can send it. */
export function MessageDraft({ prospect, patch, agency, today }: MessageDraftProps) {
  const { id, name } = prospect;
  const noteId = useId();
  const box = useRef<HTMLTextAreaElement>(null);
  const original = useMemo(() => draftFor(prospect, today), [prospect, today]);
  /** The message this browser would not copy. Out of date as soon as somebody edits it. */
  const [refused, setRefused] = useState<string | null>(null);

  const { channel, because } = original;
  const body = patch.draft ?? original.body;
  const message = composeMessage(channel, body, agency);

  const edit = (text: string) =>
    updateProspect(id, { draft: text === original.body ? null : text });

  const putBack = () => {
    box.current?.focus();
    updateProspect(id, { draft: null });
    toast("Original message put back", { undo: () => updateProspect(id, { draft: body }) });
  };

  const copy = async () => {
    const copied = await copyText(message);
    setRefused(copied ? null : message);
    if (!copied) return;
    const waiting = stageOf(patch) === "to_contact";
    toast("Message copied", {
      // Copying is not contacting, so this asks instead of assuming.
      action: waiting
        ? { label: "Mark as contacted", onSelect: () => saveStage(prospect, patch, "contacted") }
        : undefined,
    });
  };

  return (
    <Section
      title={TITLE[channel]}
      aside={
        patch.draft !== undefined && (
          <TextButton onClick={putBack}>Put the original back</TextButton>
        )
      }
    >
      <p className="text-muted">{because}</p>
      <div className="mt-1 mb-3">
        <SignatureFields agency={agency} />
      </div>
      <MessageSheet
        ref={box}
        label={`${CHANNEL_LABEL[channel]} for ${name}`}
        value={body}
        onChange={edit}
        {...signatureFor(channel, agency)}
        describedBy={noteId}
      />
      {refused === message && <CopyByHand message={message} />}
      {/* Stays in view for as long as any of the message does, unless the window is too low for both. */}
      <div className="sticky bottom-0 -mx-4 mt-3 -mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line bg-white px-4 py-3 md:-mx-5 md:px-5 xl:[@media(height<50rem)]:static">
        <Button variant="primary" icon={Copy} onClick={() => void copy()}>
          Copy message
        </Button>
        <p id={noteId} className="font-medium">
          Draft. Nothing is sent.
        </p>
      </div>
    </Section>
  );
}

const selectAll = (box: HTMLTextAreaElement | null) => {
  box?.focus();
  box?.select();
};

/** The way out when the browser keeps its clipboard to itself. */
function CopyByHand({ message }: { message: string }) {
  return (
    <div className="mt-3 rounded-sm bg-amber-100 p-3.5">
      <p role="alert">
        This browser would not copy it. The whole message is selected below, so press Ctrl+C or
        Command+C. On a phone, hold the text and choose Copy.
      </p>
      <textarea
        ref={selectAll}
        readOnly
        aria-label="Whole message to copy by hand"
        value={message}
        rows={5}
        className="scroll-thin mt-2.5 block w-full resize-none rounded-sm border border-field-edge bg-field px-3 py-2 text-base pointer-coarse:text-[1rem]"
      />
    </div>
  );
}
