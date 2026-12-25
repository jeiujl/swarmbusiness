import { useState } from "react";

export interface Draft {
  /** What the box shows. */
  text: string;
  /** Set while the box holds something that cannot be used. The stored text stays as it was. */
  unusable: boolean;
  /** Spread these three onto the input. */
  bind: {
    value: string;
    onChange: (text: string) => void;
    onFocus: () => void;
    onBlur: () => void;
  };
}

interface Options {
  /** What is in the settings now. */
  stored: string;
  store: (text: string) => void;
  /** Turns what was typed into what gets stored, or null while it cannot be used. */
  read?: (text: string) => string | null;
}

const notBlank = (text: string) => (text.trim() ? text : null);

/**
 * A text box over a stored text. Everything usable is stored as it is typed. While it is not, the box
 * keeps what was typed and the settings keep what was there before, and leaving the box brings that back.
 */
export function useDraft({ stored, store, read = notBlank }: Options): Draft {
  /** What was in the settings when the box was entered. */
  const [before, setBefore] = useState(stored);
  const [draft, setDraft] = useState<{ text: string; stored: string } | null>(null);
  // A restore, an undo or another tab changed the setting underneath: what was typed no longer counts.
  const typed = draft?.stored === stored ? draft : null;
  const text = typed?.text ?? stored;

  return {
    text,
    unusable: typed !== null && read(typed.text) === null,
    bind: {
      value: text,
      onChange: (next) => {
        const kept = read(next) ?? before;
        setDraft({ text: next, stored: kept });
        if (kept !== stored) store(kept);
      },
      onFocus: () => setBefore(stored),
      onBlur: () => setDraft(null),
    },
  };
}
