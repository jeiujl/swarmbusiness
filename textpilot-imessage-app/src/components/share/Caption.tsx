"use client";

import { ArrowCounterClockwise, PencilSimple } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { unwrite, useStudio, write } from "./studio";

/** The longest line that still reads as a headline. */
const LONGEST = 90;

/** The sentence on the poster, right under it. Theirs to change, or to leave out. */
export function Caption() {
  const line = useStudio((s) => s.now?.line ?? "");
  const written = useStudio((s) => !!s.now && s.now.lines[s.now.focus] !== undefined);
  const [draft, setDraft] = useState<string | null>(null);
  const later = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(later.current), []);
  const value = draft ?? line;

  function type(text: string) {
    setDraft(text);
    clearTimeout(later.current);
    // Laying the poster out again for every letter would make typing lag on an old phone.
    later.current = setTimeout(() => write(text), 160);
  }

  function settle() {
    if (draft === null) return;
    clearTimeout(later.current);
    write(draft.trim());
    setDraft(null);
  }

  return (
    <div className="share-caption" data-text={value}>
      <textarea
        rows={1}
        maxLength={LONGEST}
        value={value}
        aria-label="What the picture says"
        placeholder="No words, just the conversation"
        enterKeyHint="done"
        onChange={(e) => type(e.target.value.replace(/\n/g, " "))}
        onBlur={settle}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) {
            e.preventDefault();
            e.currentTarget.blur();
          }
        }}
      />
      {written ? (
        <button
          type="button"
          aria-label="Put the original words back"
          onClick={() => {
            clearTimeout(later.current);
            setDraft(null);
            unwrite();
          }}
        >
          <ArrowCounterClockwise size={18} aria-hidden="true" />
        </button>
      ) : (
        <PencilSimple size={18} aria-hidden="true" />
      )}
    </div>
  );
}
