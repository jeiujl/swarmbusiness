"use client";

import { useMemo, useState } from "react";
import { ChartCard } from "@/components/overview/chart-card";
import { Page, PageHeader, toast } from "@/components/ui";
import { computeRoi } from "@/lib/roi";
import { usePulse, useUi, useVertical, useWorkspace } from "@/lib/store";
import type { RoiInputs } from "@/lib/types";
import { Answer } from "./answer";
import { PaybackChart, PaybackTable } from "./payback-chart";
import { Recap } from "./recap";
import { PRESETS, type PresetId, matchingPreset, presetRates } from "./roi-fields";
import { RoiPitch } from "./roi-pitch";
import { TRADE_WORDS, type Trade, recapText } from "./roi-words";
import { Tape } from "./tape";

const COLUMN = "contents @4xl:flex @4xl:min-w-0 @4xl:flex-col @4xl:gap-5";

export function RoiView() {
  const vertical = useVertical();
  const { roi: inputs } = useWorkspace();
  const prospect = usePulse((state) => state.prospect);
  const setVertical = usePulse((state) => state.setVertical);
  const setRoi = usePulse((state) => state.setRoi);
  const resetRoi = usePulse((state) => state.resetRoi);
  const presenting = useUi((state) => state.presenting);
  /** Sliders keep the widest range they have needed. Starting over starts them over too. */
  const [round, setRound] = useState(0);

  const setup =
    vertical.pricing.plans.find((plan) => plan.monthly === inputs.planMonthly)?.setup ?? 0;
  const roi = useMemo(
    () => computeRoi(inputs, { setup, ...TRADE_WORDS[vertical.id].pace }),
    [inputs, setup, vertical.id],
  );
  const trade: Trade = { id: vertical.id, words: vertical.lexicon };

  const offerUndo = (title: string, before: RoiInputs) => {
    const undo = () => {
      /* The numbers belong to this industry, whichever one is open by then. */
      if (usePulse.getState().verticalId !== vertical.id) setVertical(vertical.id);
      setRoi(before);
    };
    toast({ title, action: { label: "Undo", onClick: undo } });
  };
  const startFrom = (preset: PresetId) => {
    setRoi(presetRates(preset, vertical.roiDefaults));
    /* Flipping between presets loses nothing. Leaving the owner's own rates does. */
    if (matchingPreset(inputs, vertical.roiDefaults)) return;
    const label = PRESETS.find(({ value }) => value === preset)?.label.toLowerCase();
    offerUndo(`Set to a ${label} case`, inputs);
  };
  const reset = () => {
    resetRoi();
    setRound(round + 1);
    offerUndo("Numbers reset", inputs);
  };

  if (presenting) {
    return (
      <RoiPitch
        key={vertical.id}
        vertical={vertical}
        inputs={inputs}
        roi={roi}
        trade={trade}
        onChange={setRoi}
      />
    );
  }

  const { profit } = TRADE_WORDS[vertical.id];
  return (
    <Page key={vertical.id}>
      <PageHeader
        title="ROI calculator"
        description="What the leads you miss are worth. Change any line you don't believe."
      />
      {/* Two columns with their own rhythm. On a phone they fold into one, answer first. */}
      <div className="@container">
        <div className="flex flex-col gap-5 @4xl:grid @4xl:grid-cols-[minmax(0,1fr)_20rem] @4xl:items-start @5xl:grid-cols-[minmax(0,1fr)_21rem]">
          <div className={COLUMN}>
            <Tape
              key={round}
              vertical={vertical}
              inputs={inputs}
              roi={roi}
              setup={setup}
              onChange={setRoi}
              onPreset={startFrom}
              onReset={reset}
              className="order-2"
            />
            <div className="order-3">
              <ChartCard
                id="roi-year"
                title={roi.months.length > 12 ? "The first two years" : "The first year"}
                subject="the payback"
                description="Totals so far. The plan is paid at the start of each month."
                chart={<PaybackChart roi={roi} profit={profit} />}
                table={<PaybackTable roi={roi} profit={profit} />}
              />
            </div>
          </div>
          <div className={COLUMN}>
            <Answer roi={roi} trade={trade} className="order-1" />
            <Recap
              text={recapText({ inputs, roi, setup, trade, prospect })}
              className="order-4"
            />
          </div>
        </div>
      </div>
    </Page>
  );
}
