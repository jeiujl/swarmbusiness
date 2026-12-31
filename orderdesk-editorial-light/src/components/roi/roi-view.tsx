"use client";

import { Button, Page } from "@/components/ui";
import { useHydrated } from "@/lib/hooks";
import { capital, few } from "@/lib/pitch-speech";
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
      description={
        // How many it is, only this browser knows.
        <span className={ready ? undefined : "invisible"}>
          {roi.samples > 0
            ? `Every number here can be changed. ${capital(few(roi.samples))} of these ${roi.samples === 1 ? "starts" : "start"} from the made-up quotes of the sample company. Put in your own.`
            : "Every number here can be changed, and says where it comes from."}
        </span>
      }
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

