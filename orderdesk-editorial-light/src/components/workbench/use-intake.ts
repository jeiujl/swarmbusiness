"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "@/components/ui";
import { ApiError, transcribe } from "@/lib/api-client";
import { readDocument, readText } from "@/lib/intake";
import { box } from "@/lib/saved";
import { useDesk } from "@/lib/store";
import type { SourceDoc } from "@/lib/types";

export type IntakeState =
  | { kind: "idle" }
  /** what: "the text", or the name of the file. */
  | { kind: "reading"; what: string }
  | {
      kind: "said";
      tone: "check" | "neutral";
      title: string;
      help: string;
      /** A picture of text, kept in case a connected server can read it. */
      photo: File | null;
    };

const IDLE: IntakeState = { kind: "idle" };

const note = (title: string, help: string): IntakeState => ({
  kind: "said",
  tone: "neutral",
  title,
  help,
  photo: null,
});

const trouble = (title: string, help: string, photo: File | null = null): IntakeState => ({
  kind: "said",
  tone: "check",
  title,
  help,
  photo,
});

const DRAFT = "orderdesk-draft";
const tab = box("sessionStorage");

/** What was typed and not read yet, so neither a look at something else nor a reload costs it. */
let draft: string | null = null;
export const typedSoFar = (): string => (draft ??= tab.get(DRAFT) ?? "");
export const keepTyped = (text: string) => {
  draft = text;
  if (text) tab.set(DRAFT, text);
  else tab.remove(DRAFT);
};

/** Corrections to the text of a request, one text for each, kept the same way until it is read again. */
const EDITED = "orderdesk-edited-";
const edited = new Map<string, string | null>();
export const editedText = (docId: string): string | null => {
  if (!edited.has(docId)) edited.set(docId, tab.get(EDITED + docId));
  return edited.get(docId) ?? null;
};
export const keepEdited = (docId: string, text: string | null) => {
  edited.set(docId, text);
  if (text === null) tab.remove(EDITED + docId);
  else tab.set(EDITED + docId, text);
};

/** Lets the browser show that it is reading before a long text keeps it busy. */
const painted = () => new Promise<void>((done) => requestAnimationFrame(() => setTimeout(done)));

/**
 * Turns whatever someone brings into a document on the bench. Only the last
 * thing they brought counts, so a slow file never opens over a newer one.
 * stay: they are in the middle of something. It waits in the inbox, and what
 * is on screen stays there.
 */
export function useIntake({ stay = false }: { stay?: boolean } = {}) {
  const [state, setState] = useState<IntakeState>(IDLE);
  const router = useRouter();
  const atHome = usePathname() === "/";
  const job = useRef<AbortController | null>(null);
  useEffect(() => () => job.current?.abort(), []);

  const actions = useMemo(() => {
    const begin = (what: string): AbortSignal => {
      job.current?.abort();
      job.current = new AbortController();
      setState({ kind: "reading", what });
      return job.current.signal;
    };

    const refuse = (title: string, help: string, photo: File | null = null) => {
      if (atHome) return setState(trouble(title, help, photo));
      // An order is on screen. It stays there, and so does whatever was done to it.
      setState(IDLE);
      toast({ tone: "check", title, body: help });
    };

    /** False when it is too long for one order. */
    const open = (doc: SourceDoc): boolean => {
      const desk = useDesk.getState();
      const refused = stay ? desk.receive(doc) : desk.open(doc);
      if (refused) {
        refuse(refused.title, refused.help);
        return false;
      }
      setState(IDLE);
      const show = () => router.push("/");
      if (stay) {
        toast({
          title: "In the inbox as a new request",
          body: doc.title,
          action: {
            label: "Open it",
            run: () => {
              useDesk.getState().open(doc);
              show();
            },
          },
        });
      } else if (!atHome) show();
      return true;
    };

    return {
      /** Stops reading, or takes away what was said. */
      clear: () => {
        job.current?.abort();
        setState(IDLE);
      },

      /** Reads what was typed. False when there is nothing to read. */
      readTyped: (): boolean => {
        const text = typedSoFar();
        if (!text.trim()) {
          setState(note("There is nothing to read yet", "Paste or type a request, or choose a file."));
          return false;
        }
        const signal = begin("the text");
        void painted().then(() => {
          if (!signal.aborted && open(readText(text, new Date()))) keepTyped("");
        });
        return true;
      },

      readFile: async (file: File) => {
        const signal = begin(file.name);
        const answer = await readDocument(file, new Date());
        if (signal.aborted) return;
        if (answer.ok) open(answer.doc);
        else refuse(answer.title, answer.help, answer.scan ? file : null);
      },

      /** Has a connected server read a picture. The words go to the person first, not to the engine. */
      readPhoto: async (photo: File, onText: (text: string) => void) => {
        const signal = begin(photo.name);
        try {
          const text = await transcribe(photo);
          if (signal.aborted) return;
          onText(text);
          setState(
            note(
              "Check this against the photo",
              "Handwriting is easy to misread. Put right what is wrong, then read the request.",
            ),
          );
        } catch (error) {
          if (signal.aborted) return;
          const help = error instanceof ApiError ? error.message : "Type or paste what it says instead.";
          setState(trouble("The photo could not be read", help, photo));
        }
      },
    };
  }, [atHome, router, stay]);

  return { state, ...actions };
}

export type Intake = ReturnType<typeof useIntake>;
