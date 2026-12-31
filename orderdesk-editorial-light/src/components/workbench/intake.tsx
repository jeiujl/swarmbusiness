"use client";

import clsx from "clsx";
import { ScanText, Upload } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, type ClipboardEvent } from "react";
import { Button, KeyHint, Notice, Page, Progress } from "@/components/ui";
import { useApiStatus } from "@/lib/api-client";
import { useCommands } from "@/lib/commands";
import { ACCEPT } from "@/lib/intake";
import { TOUR } from "@/lib/tour";
import { Earlier } from "./earlier";
import { Samples } from "./samples";
import { keepTyped, typedSoFar, type Intake as IntakeWork } from "./use-intake";

/** What stands in the way, or what to do next, where the person is looking. */
function Said({ intake, onPhoto }: { intake: IntakeWork; onPhoto: (photo: File) => void }) {
  const { features } = useApiStatus();
  const { state } = intake;
  if (state.kind !== "said") return null;
  const { tone, title, help, photo } = state;
  return (
    <Notice
      live
      tone={tone}
      title={title}
      className="mx-5 mb-4 max-sm:mx-4"
      action={
        photo && features.transcribe ? (
          <Button size="sm" icon={<ScanText className="size-3.5" />} onClick={() => onPhoto(photo)}>
            Read the photo
          </Button>
        ) : null
      }
    >
      {help}
      {photo && !features.transcribe ? (
        <>
          {" "}
          A connected server can read photos.{" "}
          <Link href="/connections" className="text-carbon underline underline-offset-2">
            Set one up
          </Link>
        </>
      ) : null}
    </Notice>
  );
}

/** The empty desk: one blank sheet, the cursor already on it. */
export function Intake({ intake }: { intake: IntakeWork }) {
  const field = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const { state, readTyped, readFile, readPhoto, clear } = intake;
  const reading = state.kind === "reading" ? state.what : null;

  const commands = useMemo(() => {
    const read = () => {
      if (!readTyped()) field.current?.focus();
    };
    const choose = () => picker.current?.click();
    return [
      {
        id: "intake.read",
        label: "Read this request",
        group: "This request",
        keys: "mod+enter",
        whileTyping: true,
        run: read,
      },
      { id: "intake.choose", label: "Choose a file", group: "This request", keywords: ["upload", "pdf", "open"], run: choose },
    ];
  }, [readTyped]);
  useCommands(commands);
  const [read, choose] = commands;

  // Words typed earlier come back here, because the page from the server cannot know them. Ones typed while it was loading win.
  useEffect(() => {
    const box = field.current!;
    if (box.value) keepTyped(box.value);
    else box.value = typedSoFar();
    const { length } = box.value;
    box.setSelectionRange(length, length);
  }, []);

  const onType = () => {
    keepTyped(field.current!.value);
    if (state.kind === "said") clear();
  };

  /** A picture or a file copied from somewhere else has no words to paste. */
  const onPaste = (event: ClipboardEvent) => {
    const { files, types } = event.clipboardData;
    if (files.length === 0 || types.includes("text/plain")) return;
    event.preventDefault();
    void readFile(files[0]);
  };

  const onPhoto = (photo: File) =>
    readPhoto(photo, (text) => {
      field.current!.value = text;
      keepTyped(text);
      field.current!.focus();
    });

  return (
    <div className="min-h-full bg-desk">
      <Page
        title="Drop in whatever the contractor sent"
        description="It reads emails, texts, PDFs, spreadsheets and Word files, typos and all."
      >
        <div className="grid gap-x-12 gap-y-10 xl:grid-cols-[minmax(0,1fr)_27.5rem]">
          <form
            data-tour={TOUR.intake}
            onSubmit={(event) => {
              event.preventDefault();
              read.run();
            }}
            className="@container flex h-[clamp(22rem,calc(100dvh-14.5rem),38rem)] flex-col rounded-sheet border border-transparent bg-paper shadow-paper has-[textarea:focus]:border-carbon-line max-sm:h-88"
          >
            <div className="flex items-baseline justify-between gap-4 px-8 pt-6 text-small max-sm:px-5 max-sm:pt-5">
              <label htmlFor="request" className="font-medium">
                Paste a request
              </label>
              <span className="text-ink-3 touch:hidden">or drop a file anywhere</span>
            </div>
            <textarea
              ref={field}
              id="request"
              autoFocus
              onInput={onType}
              onPaste={onPaste}
              spellCheck={false}
              placeholder="The whole message works best. The sender and the signature say whose order it is."
              className="min-h-0 flex-1 resize-none bg-transparent px-8 pt-3 pb-6 font-serif text-[1.0625rem] leading-7 outline-none placeholder:font-sans placeholder:text-body placeholder:leading-7 placeholder:text-ink-3 max-sm:px-5"
            />
            <Said intake={intake} onPhoto={onPhoto} />
            {reading ? (
              <Progress label={`Reading ${reading}`} className="-mb-px rounded-none" />
            ) : null}
            <div className="flex min-h-16 flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3 max-sm:px-4">
              {reading ? (
                <>
                  <p role="status" className="min-w-0 flex-1 truncate text-body text-ink-2">
                    Reading {reading}
                  </p>
                  <Button variant="quiet" onClick={clear}>
                    Cancel
                  </Button>
                </>
              ) : (
                <div className="flex items-center gap-4">
                  <Button icon={<Upload className="size-4" />} onClick={choose.run}>
                    Choose a file
                  </Button>
                  <p className="text-small text-ink-3 @max-[35rem]:hidden">It stays in this browser.</p>
                </div>
              )}
              <Button type="submit" variant="primary" disabled={reading !== null} className={clsx(reading && "max-sm:hidden")}>
                Read this request
                <KeyHint keys="mod+enter" onInk />
              </Button>
            </div>
          </form>
          <Samples />
        </div>
        <Earlier className="mt-12" />
        <input
          ref={picker}
          type="file"
          accept={ACCEPT}
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = ""; // The same file can be chosen again after a fix.
            if (file) void readFile(file);
          }}
        />
      </Page>
    </div>
  );
}
