import type { Ref } from "react";
import { cn } from "@/lib/cn";
import { PROSPECTING_LIMITS } from "@/lib/settings";

/** 16px on touch screens, because iOS zooms the page into anything smaller. */
const TEXT =
  "px-3.5 text-base leading-[1.55] whitespace-pre-wrap wrap-anywhere pointer-coarse:text-[1rem]";

export interface MessageSheetProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** The signature, which is typed somewhere else but copied along with the rest. */
  before: string;
  after: string;
  describedBy?: string;
  ref?: Ref<HTMLTextAreaElement>;
}

/**
 * The whole message on one sheet, line for line as it gets copied. The box to type in has no edge of
 * its own, so the signature reads as part of the text.
 */
export function MessageSheet({
  label,
  value,
  onChange,
  before,
  after,
  describedBy,
  ref,
}: MessageSheetProps) {
  const left = PROSPECTING_LIMITS.draft - value.length;
  return (
    <>
      <div className="rounded-sm border border-field-edge bg-field py-3 has-[textarea:focus-visible]:outline-2 has-[textarea:focus-visible]:outline-offset-2 has-[textarea:focus-visible]:outline-(--ring)">
        {before && <p className={TEXT}>{before}</p>}
        {/* The text is drawn twice, once unseen, so that the box is always as tall as what is in it. */}
        <div className="grid *:[grid-area:1/1]">
          <div aria-hidden="true" className={cn(TEXT, "invisible")}>
            {`${value}\u200b`}
          </div>
          <textarea
            ref={ref}
            aria-label={label}
            aria-describedby={describedBy}
            value={value}
            maxLength={PROSPECTING_LIMITS.draft}
            onChange={(event) => onChange(event.target.value)}
            className={cn(TEXT, "block size-full resize-none overflow-hidden outline-none")}
          />
        </div>
        {/* Its first line break is the one between this paragraph and the box above. */}
        {after && <p className={TEXT}>{after.slice(1)}</p>}
      </div>
      {left < 100 && (
        <p className="mt-1.5 text-sm text-muted">
          {left > 0 ? `Room for ${left} more characters.` : "That is as long as a message can be."}
        </p>
      )}
    </>
  );
}
