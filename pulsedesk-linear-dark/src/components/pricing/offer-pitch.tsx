"use client";

import { Check } from "lucide-react";
import { Badge, Segmented } from "@/components/ui";
import { useBusiness } from "@/lib/store";
import type { PricingPlan, VerticalConfig } from "@/lib/types";
import { type Cover, WIN, coverLine } from "./cover";
import { CoverRuler } from "./cover-ruler";
import { Price } from "./plan-sheet";
import { everythingIn, setupText } from "./plans";

/** The last beat of the pitch: one plan, one price, and what one job pays for. */
export function OfferPitch({
  vertical,
  plan,
  cover,
  onPick,
}: {
  vertical: VerticalConfig;
  plan: PricingPlan;
  cover: Cover;
  onPick: (plan: PricingPlan) => void;
}) {
  const business = useBusiness();
  const { plans } = vertical.pricing;
  const line = coverLine(cover, vertical.id, vertical.lexicon);
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-var(--dock-h))] w-full max-w-6xl flex-col justify-center px-8 py-[clamp(1rem,3dvh,2rem)] max-md:justify-start max-md:px-4">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h1 className="text-lg text-ink-2">What it costs {business.name}</h1>
        <Segmented
          label="Plan"
          value={plan.id}
          onValueChange={(id) => {
            const picked = plans.find((item) => item.id === id);
            if (picked) onPick(picked);
          }}
          options={plans.map(({ id, name }) => ({ value: id, label: name }))}
        />
      </div>
      <div className="mt-[clamp(1rem,3dvh,2rem)] grid items-start gap-x-16 gap-y-6 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div data-testid={`plan-${plan.id}`}>
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-semibold">{plan.name}</h2>
            {plan.recommended && <Badge tone="info">Recommended</Badge>}
          </div>
          <p className="mt-2 text-xl">
            <Price plan={plan} className="text-[clamp(3.5rem,9vw,7rem)] leading-none" />
          </p>
          <p className="mt-3 text-lg text-ink-2">{setupText(plan)}</p>
        </div>
        <ul className="flex flex-col gap-[clamp(0.25rem,0.9dvh,0.625rem)] text-lg">
          {everythingIn(plan, plans).map((item) => (
            <li key={item} className="flex gap-3">
              <Check aria-hidden className="mt-1 size-4 shrink-0 text-ink-2" strokeWidth={2} />
              {item}
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-[clamp(1rem,3.5dvh,2.5rem)]">
        <p aria-live="polite" className="text-2xl font-semibold text-balance">
          {line}
        </p>
        <CoverRuler
          months={cover.months}
          noun={WIN[vertical.id].short}
          label={line}
          size="lg"
          className="mt-3"
        />
      </div>
    </div>
  );
}
