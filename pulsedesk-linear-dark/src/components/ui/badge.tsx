import type { ComponentProps } from "react";
import type { Tone } from "@/lib/types";
import { cn } from "@/lib/utils";

const DOTS: Record<Tone, string> = {
  neutral: "bg-ink-4",
  info: "bg-ink",
  answered: "bg-answered",
  waiting: "bg-waiting",
  missed: "bg-missed",
};

const BADGES: Record<Tone, string> = {
  neutral: "border-line text-ink-2",
  info: "border-line-strong text-ink",
  answered: "border-answered/30 bg-answered/10 text-answered-ink",
  waiting: "border-waiting/30 bg-waiting/10 text-waiting-ink",
  missed: "border-missed/35 bg-missed/10 text-missed-ink",
};

/** Status mark. Always next to a word: colour alone never carries the meaning. */
export function Dot({ tone = "neutral", className }: { tone?: Tone; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("inline-block size-1.5 shrink-0 rounded-full", DOTS[tone], className)}
    />
  );
}

export function Badge({
  tone = "neutral",
  dot = false,
  className,
  children,
  ...props
}: ComponentProps<"span"> & { tone?: Tone; dot?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center gap-1.5 rounded-sm border px-1.5 text-xs font-medium whitespace-nowrap",
        BADGES[tone],
        className,
      )}
      {...props}
    >
      {dot && <Dot tone={tone} />}
      {children}
    </span>
  );
}
