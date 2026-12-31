import clsx from "clsx";
import { TriangleAlert } from "lucide-react";
import { GUTTER, Unfold } from "./issue-frame";

/** Above the lines when some of them mean something else than on the day they were decided on. The questions are on the lines. */
export function LookAgain({ children }: { children: string }) {
  return (
    <Unfold>
      <p role="status" className={clsx("flex items-start gap-2.5 border-t border-check-line bg-check-wash py-3 font-medium text-pretty", GUTTER)}>
        <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-check" />
        {children}
      </p>
    </Unfold>
  );
}
