import type { Metadata } from "next";
import Link from "next/link";
import { Address } from "@/components/landing/Address";
import { ANSWER, Stop } from "@/components/landing/Stop";
import { Bubble } from "@/components/ui/Bubble";
import { UnsentText } from "@/components/ui/UnsentText";

export const metadata: Metadata = { title: "That page isn’t here" };

export default function NotFound() {
  return (
    <Stop
      title="That one didn’t go through."
      answers={[
        <Bubble key="home" as={Link} href="/" tone="tint" className={ANSWER}>
          take me home
        </Bubble>,
        <UnsentText key="help" text="what can you do?" className={ANSWER} />,
      ]}
    >
      <div className="grid max-w-[82%] justify-items-end gap-[9px] justify-self-end">
        <Bubble>
          <Address />
        </Bubble>
        {/* Messages' own words for it, in its red, darkened until it's easy to read this small. */}
        <p className="mr-1.5 text-[13px]/4 text-[color-mix(in_srgb,var(--ios-red)_82%,var(--ink))]">Not Delivered</p>
      </div>
      <Bubble side="left" tone="gray" className="max-w-[82%]">
        There’s no page at that address. It may have moved, or a letter went missing.
      </Bubble>
    </Stop>
  );
}
