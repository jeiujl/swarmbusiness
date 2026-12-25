"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ANSWER, Stop } from "@/components/landing/Stop";
import { Bubble } from "@/components/ui/Bubble";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Stop
      title="Something broke."
      answers={[
        <Bubble key="again" as="button" tone="tint" className={ANSWER} onClick={retry}>
          try again
        </Bubble>,
        <Bubble key="home" as={Link} href="/" tone="tint" className={ANSWER}>
          take me home
        </Bubble>,
      ]}
    >
      <Bubble side="left" tone="gray" tail={false} className="max-w-[82%]">
        This page hit a problem, and it’s on us.
      </Bubble>
      <Bubble side="left" tone="gray" className="-mt-[11px] max-w-[82%]">
        Trying again usually sorts it out. Your thread is safe in this tab.
      </Bubble>
    </Stop>
  );
}
