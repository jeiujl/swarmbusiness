import { Lamp } from "@/components/ui/lamp";
import { cn } from "@/lib/cn";
import { count, plural } from "@/lib/format";
import type { ProspectFindings, ResultGroup } from "@/lib/prospects";
import type { Prospect, TestCallResult } from "@/lib/types";
import { TEST_RESULT_LAMP } from "./words";

const ENDED: Record<TestCallResult, string> = {
  no_answer: "rang out",
  voicemail: "went to voicemail",
  answered: "picked up",
};

export interface FindingStripProps {
  findings: ProspectFindings;
  /** Shops left in the list below. The lamps of the others go dim. */
  listed: ReadonlySet<string>;
}

/**
 * What the evenings of test calls found, once in words and once in lamps, one lamp per shop. It always
 * speaks for the whole list. Filters only dim the shops that they hide.
 */
export function FindingStrip({ findings, listed }: FindingStripProps) {
  const { tested, missed, missed247, groups } = findings;
  return (
    <section
      aria-labelledby="finding"
      className="surface-console mb-3.5 rounded-md border border-edge px-4 py-4 md:px-5"
    >
      {/* Two blocks, so that a narrow screen breaks between the sentences first. */}
      <h2 id="finding" className="text-[1.625rem] leading-[1.12] min-[90rem]:text-[1.875rem]">
        <span className="inline-block">
          {count(missed)} of {plural(tested, "shop")} did not pick up after 6{"\u00a0"}PM.
        </span>{" "}
        <span className="inline-block">
          {count(missed247)} of those {count(missed)} advertise 24/7.
        </span>
      </h2>
      <ul className="mt-3.5 flex flex-col gap-2.5 md:flex-row md:justify-between md:gap-5">
        {groups.map((group) => (
          <Group key={group.result} group={group} listed={listed} />
        ))}
      </ul>
    </section>
  );
}

function Group({ group, listed }: { group: ResultGroup; listed: ReadonlySet<string> }) {
  const { result, shops, advertise247 } = group;
  if (shops.length === 0) return null;
  const lamps = (from: readonly Prospect[]) =>
    from.map(({ id }) => (
      <Lamp
        key={id}
        tone={TEST_RESULT_LAMP[result]}
        className={cn("transition-opacity duration-150", !listed.has(id) && "opacity-25")}
      />
    ));
  return (
    <li>
      {/* The rule runs under the shops that advertise 24/7. */}
      <div aria-hidden="true" className="flex gap-1.5 lg:gap-2">
        {advertise247 > 0 && (
          <span className="flex gap-1.5 border-b-2 border-hivis pb-1.5 lg:gap-2">
            {lamps(shops.slice(0, advertise247))}
          </span>
        )}
        <span className="flex gap-1.5 pb-1.5 lg:gap-2">{lamps(shops.slice(advertise247))}</span>
      </div>
      <p className="mt-1 text-sm text-muted">
        <span className="font-medium text-ink">
          {count(shops.length)} {ENDED[result]}
        </span>
        {advertise247 > 0 && (
          <>
            {/* On a tablet the three groups only fit side by side with this on a line of its own. */}
            <span className="md:max-lg:sr-only">, </span>
            <span className="inline-block md:max-lg:block">
              {count(advertise247)} advertise 24/7
            </span>
          </>
        )}
      </p>
    </li>
  );
}
