import { Fragment } from "react";
import { fillSlots, findSlots, type FactSlot } from "@/lib/engine/text";

/** The gaps still open in a text, once each, in reading order. */
export function openSlots(text: string): FactSlot[] {
  const seen = new Set<string>();
  return findSlots(text).filter((slot) => {
    const key = slot.label.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Text that may have [gaps] in it. A gap stands out in blue because CreatorOS
 * left it there. Once the creator fills it in, it reads like the rest.
 */
export function SlotText({
  text,
  values = {},
  htmlFor,
  plain = false,
}: {
  text: string;
  /** Facts given so far, by lower-case label. The workspace's `slotValues`. */
  values?: Readonly<Record<string, string>>;
  /** Id of the input for a gap, so clicking the gap goes there. */
  htmlFor?: (label: string) => string | undefined;
  /** Colour only, no padding or weight. For phones, where lines have to break where the words do. */
  plain?: boolean;
}) {
  const filled = fillSlots(text, values);
  const slots = findSlots(filled);
  const look = `rounded-sm bg-wash box-decoration-clone text-ink-deep ${plain ? "" : "px-1 py-0.5 font-medium"}`;
  return (
    <>
      {slots.map((slot, index) => {
        const target = htmlFor?.(slot.label);
        return (
          <Fragment key={slot.start}>
            {filled.slice(slots[index - 1]?.end ?? 0, slot.start)}
            {target ? (
              <label htmlFor={target} className={`cursor-pointer hover:underline ${look}`}>
                {slot.token}
              </label>
            ) : (
              <span className={look}>{slot.token}</span>
            )}
          </Fragment>
        );
      })}
      {filled.slice(slots.at(-1)?.end ?? 0)}
    </>
  );
}
