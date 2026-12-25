"use client";

import { useId, useRef } from "react";
import { useDialog } from "./useDialog";

type Action = { label: string; run: () => void; tone?: "bold" | "danger" };

/** The small iOS dialog: a sentence or two and a decision. */
export function Alert({ title, message, actions, onClose }: { title: string; message?: string; actions: Action[]; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  useDialog(box, onClose);
  return (
    <div className="phone-shade" data-kind="alert" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} className="phone-alert" role="alertdialog" aria-modal="true" aria-labelledby={`${id}t`} aria-describedby={message ? `${id}m` : undefined}>
        <p id={`${id}t`} className="phone-alert-title">
          {title}
        </p>
        {message && (
          <p id={`${id}m`} className="phone-alert-message">
            {message}
          </p>
        )}
        <div className="phone-alert-actions">
          {actions.map((a) => (
            <button key={a.label} type="button" data-tone={a.tone} data-first={a.tone === "bold" ? "" : undefined} onClick={a.run}>
              {a.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
