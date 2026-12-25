import Link from "next/link";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { cn } from "@/lib/cn";
import { COUNTING_RULES } from "@/lib/counting";

/** The rules behind the numbers, for the owner who does not take them on trust. */
export function HowCounted({ className }: { className?: string }) {
  return (
    <Panel aria-labelledby="counted" className={cn("@container", className)}>
      <PanelHeader id="counted" title="How this is counted" />
      <dl className="grid gap-x-8 gap-y-4 p-4 @lg:grid-cols-2 @3xl:grid-cols-3">
        {COUNTING_RULES.map(({ term, rule }) => (
          <div key={term}>
            <dt className="font-semibold">{term}</dt>
            <dd className="mt-0.5 max-w-[60ch] text-steel-700">{rule}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-auto flex flex-wrap gap-x-5 gap-y-2 border-t border-line px-4 py-3">
        <Link
          href="/settings#hours"
          className="tap-target font-medium text-hivis-700 underline underline-offset-2"
        >
          Change business hours
        </Link>
        <Link
          href="/settings#values"
          className="tap-target font-medium text-hivis-700 underline underline-offset-2"
        >
          Change job values
        </Link>
      </p>
    </Panel>
  );
}
