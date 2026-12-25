"use client";

import { Copy } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { copyText } from "@/components/contact/copy-text";
import { TRADE_WORDS } from "@/components/roi/roi-words";
import { Page, PageHeader } from "@/components/ui";
import { money } from "@/lib/format";
import { useHotkeys } from "@/lib/hotkeys";
import { useMediaQuery } from "@/lib/hooks";
import { usePaletteCommands } from "@/lib/palette";
import { ROUTES } from "@/lib/routes";
import { usePulse, useUi, useVertical, useWorkspace } from "@/lib/store";
import type { PricingPlan, RoiInputs, VerticalConfig } from "@/lib/types";
import { type Cover, WIN, coverLine, coverOf, sayMonths } from "./cover";
import { CoverRuler } from "./cover-ruler";
import { offerText } from "./offer";
import { OfferPitch } from "./offer-pitch";
import { PlanList, PlanSheet } from "./plan-sheet";
import { offeredIn, recommendedIn } from "./plans";

const capital = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

/** The arithmetic behind the line above it, and the way to argue with it. */
function Working({ vertical, roi, cover }: { vertical: VerticalConfig; roi: RoiInputs; cover: Cover }) {
  const { ticket, marginHint } = TRADE_WORDS[vertical.id];
  const { avgTicket, marginPct } = vertical.roiDefaults;
  const isSample = roi.avgTicket === avgTicket && roi.marginPct === marginPct;
  return (
    <p className="mt-1.5 max-w-[80ch] text-base text-pretty text-ink-2">
      {ticket}: {money(roi.avgTicket)}. Left {marginHint.charAt(0).toLowerCase()}
      {marginHint.slice(1)}: {roi.marginPct}%, or {money(Math.floor(cover.profit))}.{" "}
      {isSample ? "Those are sample numbers. " : "Those are the numbers you entered. "}
      <Link
        href={ROUTES.roi}
        className="rounded-xs text-ink underline decoration-white/30 underline-offset-4 hover:decoration-ink"
      >
        {isSample ? "Use your own" : "Change them"}
      </Link>
    </p>
  );
}

export function PricingView() {
  const vertical = useVertical();
  const { roi } = useWorkspace();
  const prospect = usePulse((state) => state.prospect);
  const setRoi = usePulse((state) => state.setRoi);
  const presenting = useUi((state) => state.presenting);
  const hasRoomForSheet = useMediaQuery("(min-width: 64rem)");

  const { plans, terms } = vertical.pricing;
  const plan = offeredIn(plans, roi.planMonthly);
  const cover = coverOf(plan.monthly, roi);

  const copyOffer = useMemo(
    () => (chosen: PricingPlan) =>
      void copyText(
        offerText({
          plan: chosen,
          plans,
          coverage: coverLine(
            coverOf(chosen.monthly, roi),
            vertical.id,
            vertical.lexicon,
            chosen.name,
          ),
          terms,
          prospect,
        }),
        `${chosen.name} offer`,
      ),
    [plans, terms, roi, vertical, prospect],
  );

  useHotkeys(
    { c: () => copyOffer(recommendedIn(plans)) },
    { group: "Pricing", labels: { c: `Copy the ${recommendedIn(plans).name} offer` } },
  );
  usePaletteCommands(
    useMemo(
      () =>
        plans.map((item) => ({
          id: `offer ${item.id}`,
          title: `Copy the ${item.name} offer`,
          keywords: ["price", "plan", "quote", money(item.monthly)],
          shortcut: item.recommended ? "c" : undefined,
          icon: Copy,
          run: () => copyOffer(item),
        })),
      [plans, copyOffer],
    ),
  );

  if (presenting) {
    return (
      <OfferPitch
        key={vertical.id}
        vertical={vertical}
        plan={plan}
        cover={cover}
        onPick={({ monthly }) => setRoi({ planMonthly: monthly })}
      />
    );
  }

  const line = coverLine(cover, vertical.id, vertical.lexicon, plan.name);
  const { one, short } = WIN[vertical.id];
  const Plans = hasRoomForSheet ? PlanSheet : PlanList;
  return (
    <Page key={vertical.id}>
      <PageHeader
        title="Pricing"
        description="Three plans. Each one does everything the smaller one does."
      />
      <section aria-labelledby="what-one-pays" className="mt-1">
        <h2 id="what-one-pays" className="text-2xl font-semibold text-balance">
          {line}
        </h2>
        <Working vertical={vertical} roi={roi} cover={cover} />
        <CoverRuler months={cover.months} noun={short} label={line} className="mt-5" />
      </section>
      <Plans
        plans={plans}
        coverLabel={`${one} pays for`}
        coverText={(item) => capital(sayMonths(coverOf(item.monthly, roi).months))}
        onCopy={copyOffer}
      />
      <p className="max-w-[80ch] text-pretty text-ink-2">{terms}</p>
    </Page>
  );
}
