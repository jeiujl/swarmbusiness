"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { SlotText } from "@/components/ui/slot-text";

/** Where the words stop, in pixels from the top left of the text. */
interface Cut {
  right: number;
  top: number;
}

/**
 * Text that shows its first few lines and hides the rest behind "more", the way
 * the app does. The cut follows the browser's own line breaks, so it falls
 * where it would on a phone this wide. The hidden words are only clipped, so a
 * screen reader still gets all of them.
 */
export function CutText({
  text,
  lines,
  lead,
  onCut,
  className = "",
}: {
  text: string;
  lines: number;
  /** A handle in bold in front of the text, as captions have. */
  lead?: string;
  /** Told whether anything is hidden, whenever the text or the phone changes size. */
  onCut?: (isCut: boolean) => void;
  className?: string;
}) {
  const words = useRef<HTMLParagraphElement>(null);
  const more = useRef<HTMLSpanElement>(null);
  const [cut, setCut] = useState<Cut | null>(null);
  const tell = useEffectEvent((isCut: boolean) => onCut?.(isCut));

  useEffect(() => {
    const element = words.current;
    if (!element) return;
    const measure = () => {
      const next = findCut(element, more.current?.offsetWidth ?? 0);
      setCut(next);
      tell(next !== null);
    };
    // Reports once straight away, then whenever the phone changes size.
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    void document.fonts.ready.then(measure);
    return () => observer.disconnect();
  }, [text, lead, lines]);

  const shape = cut && `polygon(0 0, 100% 0, 100% ${cut.top}px, ${cut.right}px ${cut.top}px, ${cut.right}px 100%, 0 100%)`;
  return (
    <div className={`relative ${className}`}>
      <p
        ref={words}
        style={{ maxHeight: `${lines}lh`, clipPath: shape ?? undefined }}
        className="overflow-hidden [overflow-wrap:anywhere] whitespace-pre-wrap"
      >
        {lead && <span className="font-semibold">{lead} </span>}
        <SlotText plain text={text} />
      </p>
      <span
        ref={more}
        aria-hidden
        style={cut ? { left: cut.right, top: cut.top } : undefined}
        className={`absolute whitespace-nowrap text-graphite ${cut ? "" : "invisible"}`}
      >
        … more
      </span>
    </div>
  );
}

/** The end of the last word that leaves room for "… more" on the last line, or null when it all fits. */
function findCut(element: HTMLElement, room: number): Cut | null {
  if (element.scrollHeight <= element.clientHeight + 1) return null;
  const box = element.getBoundingClientRect();
  const top = element.clientHeight - parseFloat(getComputedStyle(element).lineHeight);
  const limit = element.clientWidth - room;

  const range = document.createRange();
  const nodes = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  let right = 0;
  let endOfWord = 0;
  while (nodes.nextNode()) {
    const node = nodes.currentNode as Text;
    for (let at = 0; at < node.length; at++) {
      range.setStart(node, at);
      range.setEnd(node, at + 1);
      const place = range.getClientRects()[0];
      // A line break has no box of its own, and neither does half an emoji.
      if (!place) continue;
      const middle = place.top + place.height / 2 - box.top;
      if (middle < top) continue;
      const isSpace = /\s/.test(node.data[at]!);
      const isPast = middle > element.clientHeight || place.right - box.left > limit;
      // Only when one word fills the whole line does the cut land inside it.
      if (isPast) return { right: isSpace || middle > element.clientHeight ? right : endOfWord || right, top };
      if (isSpace) endOfWord = right;
      else right = place.right - box.left;
    }
  }
  return { right, top };
}
