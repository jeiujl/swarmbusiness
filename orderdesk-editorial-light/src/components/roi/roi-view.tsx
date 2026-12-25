"use client";

import { useEffect, useRef } from "react";
import { Page } from "@/components/ui";
import { useHydrated } from "@/lib/hooks";
import { fromParams, toParams } from "@/lib/roi-fields";
import { BeforeAfter } from "./before-after";
import { BreakEven } from "./break-even";
import { Calculator } from "./calculator";
import { Measured } from "./measured";
import { openLink, useRoi } from "./roi-state";
import { Statement } from "./statement";

/** Reads numbers from the address once, then keeps the address in step with every change. */
function useAddress(roi: ReturnType<typeof useRoi>, ready: boolean) {
  const { inputs, company, edits } = roi;
  const read = useRef(false);
  useEffect(() => {
    if (!ready || read.current) return;
    read.current = true;
    const link = fromParams(new URLSearchParams(window.location.search));
    if (link) openLink(link, inputs);
  }, [ready, inputs]);

  const latest = useRef({ inputs, company });
  useEffect(() => {
    latest.current = { inputs, company };
  }, [inputs, company]);

  const written = useRef(edits);
  useEffect(() => {
    if (!ready || written.current === edits) return;
    written.current = edits;
    const query = toParams(latest.current.inputs, latest.current.company);
    window.history.replaceState(null, "", `${window.location.pathname}?${query}`);
  }, [ready, edits, company]);
}

export function RoiView() {
  const roi = useRoi();
  const ready = useHydrated();
  useAddress(roi, ready);
  const { inputs } = roi;

  return (
    <Page
      title="ROI"
      description="Every figure here is either measured from quotes on this desk or worked out from a number you can change. Nothing is hidden in a footnote."
    >
      <div className="grid items-start gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="lg:sticky lg:top-8">
          <Statement inputs={inputs} company={roi.company} ready={ready} />
        </div>
        <Calculator roi={roi} />
      </div>
      <Measured roi={roi} />
      <BeforeAfter />
      <BreakEven inputs={inputs} />
    </Page>
  );
}

