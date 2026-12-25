"use client";

import { useShallow } from "zustand/react/shallow";
import { UnsentText } from "@/components/ui/UnsentText";
import { plural } from "@/lib/sim/kit";
import { useSim } from "@/lib/sim/store";
import { handled } from "@/lib/sim/world";

/** The one review on the page that is real: what this visitor has done so far. */
export function Tally() {
  const { texts, done, memories } = useSim(useShallow((s) => handled(s.world)));
  const counts = [plural(texts, "text"), done && `${plural(done, "thing")} done`, memories && `${plural(memories, "thing")} remembered`];

  return (
    <>
      <h2 className="font-display text-title">
        {texts
          ? counts.filter(Boolean).map((count) => (
              <span key={String(count).replace(/\d/g, "")}>
                <span className="inline-block">{count}.</span>{" "}
              </span>
            ))
          : "Your review goes here."}
      </h2>
      <p className="mt-5 max-w-[24em] text-lede text-pretty text-ink-2">
        {texts ? "That’s you, since you got here." : "Send a text and this line starts keeping count."}{" "}
        <strong className="font-medium whitespace-nowrap text-ink">The rest are samples.</strong> We wrote them for the demo, because nobody has TextPilot yet.
      </p>
      <UnsentText text={texts ? "What have you done for me?" : "Remind me to call Mom at 6"} className="landing-try mt-6.5" />
    </>
  );
}
