"use client";

import { useRef, useState } from "react";
import { PilotMark } from "@/components/ui/PilotMark";
import { SITE } from "@/content/site";
import { goToShare } from "@/lib/share/open";
import { showCompanion } from "@/lib/sim/page";
import { sim } from "@/lib/sim/store";
import { Alert } from "./Alert";
import { Close, Disclose } from "./glyphs";
import { useDialog } from "./useDialog";

/** What you get when you tap a name in Messages, with the things you can do about TextPilot. */
export function ContactSheet({ onClose }: { onClose: () => void }) {
  const sheet = useRef<HTMLDivElement>(null);
  const [asking, setAsking] = useState(false);
  useDialog(sheet, onClose);

  return (
    <>
      <div className="phone-shade" data-kind="sheet" onClick={onClose} />
      <div ref={sheet} className="phone-sheet" role="dialog" aria-modal="true" aria-label={`About ${SITE.name}`} inert={asking}>
        <button type="button" className="phone-round phone-sheet-close" aria-label="Close" onClick={onClose}>
          <Close />
        </button>
        <PilotMark size={92} />
        <p className="phone-sheet-name">{SITE.name}</p>
        <p className="phone-sheet-line">An assistant you text</p>

        <dl className="phone-cells">
          <div className="phone-cell" data-stack="">
            <dt>Demo number</dt>
            <dd>{SITE.phoneDisplay}</dd>
          </div>
        </dl>

        <div className="phone-cells">
          <button
            type="button"
            className="phone-cell"
            onClick={() => {
              onClose();
              showCompanion("memory");
            }}
          >
            What it remembers
            <Disclose />
          </button>
          <button
            type="button"
            className="phone-cell"
            onClick={() => {
              onClose();
              goToShare();
            }}
          >
            Share this conversation
            <Disclose />
          </button>
          <a className="phone-cell" data-tone="action" href="/api/contact" download>
            Add to Contacts
          </a>
        </div>

        <div className="phone-cells">
          <button type="button" className="phone-cell" data-tone="danger" onClick={() => setAsking(true)}>
            Start over
          </button>
        </div>
      </div>
      {asking && (
        <Alert
          title="Start over?"
          message="This clears the conversation and everything TextPilot learned from it."
          onClose={() => setAsking(false)}
          actions={[
            { label: "Cancel", run: () => setAsking(false), tone: "bold" },
            {
              label: "Start over",
              tone: "danger",
              run: () => {
                sim().reset();
                onClose();
              },
            },
          ]}
        />
      )}
    </>
  );
}
