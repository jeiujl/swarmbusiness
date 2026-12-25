"use client";

import { CopySimple, DownloadSimple, Export, FilmStrip, ImageSquare, LinkSimple, type Icon } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { FORMATS, type Format } from "@/lib/share/layout";
import { canCopyImage } from "@/lib/share/send";
import { canShareClip, canShareImage, clip, copyLink, copyStill, onTheLink, sendLink, sendsLinks, still, stop, take, useByHand, useStudio, type Offer } from "./studio";

type Action = "clip" | "still" | "copy" | "link";
type Look = { label: string; Icon: Icon; run: () => Promise<void> };

/** The first one is the big button: a clip for a story, a link for a link preview. */
const ORDER: Record<Format, Action[]> = {
  story: ["clip", "still", "copy", "link"],
  square: ["clip", "still", "copy", "link"],
  link: ["link", "still", "copy", "clip"],
};

const OFFER: Record<Offer["do"], string> = { still: "Save the image", story: "Make it a story", link: "Copy the link" };

/** What this browser can do, asked once. The studio only ever runs in one. */
function abilities() {
  const clips = canShareClip();
  const sheet = sendsLinks();
  const copies: Look = { label: "Copy link", Icon: LinkSimple, run: copyLink };
  const sends: Look = { label: "Share link", Icon: Export, run: sendLink };
  return {
    clip: { label: clips ? "Share clip" : "Save clip", Icon: clips ? Export : FilmStrip, run: clip } satisfies Look,
    still: { label: canShareImage() ? "Share image" : "Save image", Icon: canShareImage() ? ImageSquare : DownloadSimple, run: still } satisfies Look,
    copy: canCopyImage() ? ({ label: "Copy image", Icon: CopySimple, run: copyStill } satisfies Look) : null,
    /** The share sheet gets the link when that's what is being shared, or when it won't take files. */
    link: (format: Format) => (sheet && (format === "link" || !clips) ? sends : copies),
    clips,
  };
}

/** What they'd be getting, for when there's nothing to report. */
function Details() {
  const format = useStudio((s) => s.now!.format);
  const length = useStudio((s) => s.now!.scene.length);
  const linkless = useStudio((s) => s.link?.ok === false);
  const same = useStudio(onTheLink);
  const { w, h } = FORMATS[format];
  const size = `${w} by ${h}`;
  if (format !== "link") return `${Math.round(length)} seconds, ${size}. ${format === "story" ? "Fills the screen in stories and statuses." : "Sits well in a feed or a group chat."}`;
  if (linkless) return `${size}, the shape of a link preview.`;
  return same ? "What people see when you paste your link somewhere." : `${size}. The link itself comes with its own picture, of everything it plays.`;
}

function Status() {
  const note = useStudio((s) => s.note);
  const ready = useStudio((s) => !!s.now);
  const url = useByHand((s) => s.url);
  return (
    <div className="share-status">
      {!note && ready && (
        <p className="text-ink-2">
          <Details />
        </p>
      )}
      <p role="status" className={note?.problem ? "text-ink" : "text-ink-2"}>
        {note?.text}
      </p>
      {note?.offer && (
        <button type="button" className="share-text-button" onClick={() => take(note.offer!)}>
          {OFFER[note.offer.do]}
        </button>
      )}
      {url && <input readOnly value={url} aria-label="Your link" className="share-by-hand" onFocus={(e) => e.currentTarget.select()} />}
    </div>
  );
}

/** Asking for a clip swaps that button for one that stops it. The focus goes along, and back when it's over. */
function useHandover(busy: boolean) {
  const start = useRef<HTMLButtonElement>(null);
  const halt = useRef<HTMLButtonElement>(null);
  const was = useRef(busy);
  useEffect(() => {
    if (was.current === busy) return;
    was.current = busy;
    if (busy) halt.current?.focus({ preventScroll: true });
    else if (document.activeElement === document.body) start.current?.focus({ preventScroll: true });
  }, [busy]);
  return { start, halt };
}

export function Actions() {
  const format = useStudio((s) => s.now?.format ?? "story");
  const making = useStudio((s) => s.making);
  const ready = useStudio((s) => !!s.now);
  const finished = useStudio((s) => !!s.clip);
  const [can] = useState(abilities);
  const [first, ...rest] = ORDER[format];
  const look = (action: Action) => (action === "link" ? can.link(format) : can[action]);
  const main = look(first)!;
  const percent = Math.floor((making ?? 0) * 100);
  const { start, halt } = useHandover(making !== null);

  return (
    <section aria-label="Share it" className="share-actions">
      {making === null ? (
        <button ref={first === "clip" ? start : undefined} type="button" className="share-main" onClick={() => void main.run()} disabled={!ready} data-testid={`share-${first}`}>
          <main.Icon size={20} weight="bold" aria-hidden="true" />
          {first === "clip" && finished && can.clips ? "Share it now" : main.label}
        </button>
      ) : (
        <div className="share-making" style={{ "--share-made": making } as CSSProperties}>
          <span className="share-making-fill" />
          <span role="progressbar" aria-label="Making the clip" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="relative">
            Making the clip, <span className="tabular-nums">{percent}%</span>
          </span>
          <button ref={halt} type="button" onClick={stop}>
            Stop
          </button>
        </div>
      )}
      <div className="share-tiles">
        {rest.map((action) => {
          const tile = look(action);
          return (
            tile && (
              <button
                key={action}
                ref={action === "clip" ? start : undefined}
                type="button"
                className="share-tile"
                onClick={() => void tile.run()}
                disabled={!ready || (action === "clip" && making !== null)}
                data-testid={`share-${action}`}
              >
                <tile.Icon size={20} aria-hidden="true" />
                {tile.label}
              </button>
            )
          );
        })}
      </div>
      <Status />
    </section>
  );
}
