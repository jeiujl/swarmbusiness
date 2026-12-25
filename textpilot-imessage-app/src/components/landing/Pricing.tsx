import { PricePanel } from "./PricePanel";
import { Section } from "./Section";

export function Pricing() {
  return (
    <Section id="pricing">
      <PricePanel>
        <h2 className="font-display text-title">
          <span className="inline-block">Start free.</span> <span className="inline-block">Pay when it’s saving you time.</span>
        </h2>
        <p className="mt-5 max-w-[27em] text-lede text-balance text-ink-2">These are the prices we’re planning. Nobody is charged today, and there’s no card to enter.</p>
      </PricePanel>
    </Section>
  );
}
