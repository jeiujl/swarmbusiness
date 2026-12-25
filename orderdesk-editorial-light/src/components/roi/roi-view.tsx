"use client";

import { Button, Page } from "@/components/ui";
import { useHydrated } from "@/lib/hooks";
import { BeforeAfter } from "./before-after";
import { BreakEven } from "./break-even";
import { Calculator } from "./calculator";
import { Measured } from "./measured";
import { useRoi } from "./roi-state";
import { SPLIT } from "./section";
import { Statement } from "./statement";
import { TAKE_AWAY_ID, TakeAway } from "./take-away";
import { useAddress } from "./use-address";

export function RoiView() {
  const roi = useRoi();
  const ready = useHydrated();
  useAddress(roi, ready);
  const { inputs } = roi;

  return (
    <Page
      // Holds the labels only a screen reader sees. Placed on the document, they would let it scroll past its end.
      className="relative"
      title="ROI"
      description="Every figure here is either measured from quotes on this desk or worked out from a number you can change."
      actions={
        <Button
          onClick={() => {
            const section = document.getElementById(TAKE_AWAY_ID);
            section?.scrollIntoView();
            section?.querySelector("input")?.focus({ preventScroll: true });
          }}
        >
          Get the business case
        </Button>
      }
    >
      <div className={SPLIT}>
        <div className="lg:sticky lg:top-8">
          <Statement inputs={inputs} company={roi.company} ready={ready} />
        </div>
        <Calculator roi={roi} />
      </div>
      <Measured roi={roi} />
      <BeforeAfter />
      <BreakEven inputs={inputs} />
      <TakeAway roi={roi} />
    </Page>
  );
}

