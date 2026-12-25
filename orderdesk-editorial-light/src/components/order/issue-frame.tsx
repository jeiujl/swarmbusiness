import clsx from "clsx";
import {
  Ban,
  Check,
  CircleQuestionMark,
  Clock3,
  CornerDownRight,
  Info,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { Kbd } from "@/components/ui";
import type { TourStop } from "@/lib/tour";

export type IssueTone = "check" | "stop" | "ask" | "wait";

const TONE: Record<IssueTone, { icon: LucideIcon; band: string; mark: string }> = {
  check: { icon: TriangleAlert, band: "border-check-line bg-check-wash", mark: "text-check" },
  stop: { icon: Ban, band: "border-stop-line bg-stop-wash", mark: "text-stop" },
  ask: { icon: CircleQuestionMark, band: "border-line bg-desk", mark: "text-ink-2" },
  wait: { icon: Clock3, band: "border-line bg-desk", mark: "text-ink-2" },
};

/** Side padding shared by everything in the list, so columns line up from edge to edge. */
export const GUTTER = "px-6 max-sm:px-4";

/** Lines words up with the item in the row above. */
const INDENT = clsx("line-indent", GUTTER);

/** Grows into place when it opens under a line, and simply is there when the page loads. */
export function Unfold({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-hidden transition-[height,opacity] duration-240 ease-settle [interpolate-size:allow-keywords] in-data-live:starting:h-0 in-data-live:starting:opacity-0">
      {children}
    </div>
  );
}

/** A question about one line: what is wrong, what it could be instead, and the answers as buttons. */
export function IssueFrame({
  tone,
  title,
  instead,
  children,
  actions,
  tour,
}: {
  tone: IssueTone;
  title: ReactNode;
  /** The line as it would be, in the same columns as the line above it. */
  instead?: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  tour?: TourStop;
}) {
  const { icon: Icon, band, mark } = TONE[tone];
  return (
    <Unfold>
      <section data-tour={tour} className={clsx("flex flex-col gap-2.5 border-t py-3", band)}>
        <div className={INDENT}>
          <Icon aria-hidden="true" className={clsx("mt-0.5 size-4 justify-self-end", mark)} />
          <div className="min-w-0">
            <p className="font-medium text-pretty">{title}</p>
            {children}
          </div>
        </div>
        {instead ? (
          <div className={clsx("line-grid", GUTTER)}>
            <CornerDownRight
              aria-hidden="true"
              className="size-4 justify-self-end text-ink-3 [grid-area:no]"
            />
            {instead}
          </div>
        ) : null}
        {actions ? (
          <div className={INDENT}>
            <div className="col-start-2 flex flex-wrap items-center gap-2">{actions}</div>
          </div>
        ) : null}
      </section>
    </Unfold>
  );
}

/** One quiet line: something that was settled, or something to know. */
export function QuietLine({
  kind,
  children,
  action,
}: {
  kind: "settled" | "note";
  children: ReactNode;
  action?: ReactNode;
}) {
  const Icon = kind === "settled" ? Check : Info;
  return (
    <Unfold>
      <div className={clsx("pb-2 text-small text-ink-2", INDENT)}>
        <Icon
          aria-hidden="true"
          className={clsx("mt-0.5 size-3.5 justify-self-end", kind === "settled" ? "text-good" : "text-ink-3")}
        />
        <p className="min-w-0 text-pretty">
          {children}
          {action ? <> {action}</> : null}
        </p>
      </div>
    </Unfold>
  );
}

/** Undo, and other small steps inside a sentence. */
export function TextButton({
  label,
  children,
  onClick,
}: {
  /** Says which one, for people who hear a list of buttons: "Undo price on line 4". */
  label?: string;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="relative rounded-tag font-medium text-carbon hover:underline touch:after:absolute touch:after:-inset-x-2 touch:after:-inset-y-2.5"
    >
      {children}
    </button>
  );
}

/**
 * Shown in buttons on screens with a keyboard, so shortcuts are learned on the
 * job. Not part of the button's name.
 */
export const KeyHint = ({ keys, onInk }: { keys: string; onInk?: boolean }) => (
  <span aria-hidden="true" className="inline-flex touch:hidden">
    <Kbd keys={keys} onInk={onInk} />
  </span>
);
