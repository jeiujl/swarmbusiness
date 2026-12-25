import clsx from "clsx";
import { Ban, CircleCheck, Info, TriangleAlert, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export type NoticeTone = "neutral" | "good" | "check" | "stop";

const TONE: Record<NoticeTone, { icon: LucideIcon; box: string; mark: string }> = {
  neutral: { icon: Info, box: "border-line bg-desk", mark: "text-ink-2" },
  good: { icon: CircleCheck, box: "border-good-line bg-good-wash", mark: "text-good" },
  check: { icon: TriangleAlert, box: "border-check-line bg-check-wash", mark: "text-check" },
  stop: { icon: Ban, box: "border-stop-line bg-stop-wash", mark: "text-stop" },
};

/**
 * Something to know before going on, in place: what happened, then what to do.
 * For the result of an action use a toast. Set live when it can appear while
 * someone is working, so it is read out.
 */
export function Notice({
  tone = "neutral",
  title,
  children,
  action,
  live = false,
  className,
}: {
  tone?: NoticeTone;
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  live?: boolean;
  className?: string;
}) {
  const { icon: Icon, box, mark } = TONE[tone];
  return (
    <div
      role={live ? (tone === "stop" ? "alert" : "status") : undefined}
      className={clsx("flex items-start gap-3 rounded-panel border px-4 py-3", box, className)}
    >
      <Icon aria-hidden="true" className={clsx("mt-0.5 size-4 shrink-0", mark)} />
      <div className="min-w-0 flex-1">
        <p className="text-body font-medium">{title}</p>
        {children ? <div className="mt-0.5 text-body text-pretty text-ink-2">{children}</div> : null}
        {action ? <div className="mt-2.5 flex flex-wrap items-center gap-2">{action}</div> : null}
      </div>
    </div>
  );
}
