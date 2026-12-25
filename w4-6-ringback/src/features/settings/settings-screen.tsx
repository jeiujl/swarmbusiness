"use client";

import { Play, RotateCcw } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/shell/page-header";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { SETTINGS_SECTIONS, type SettingsSection } from "@/lib/settings-edit";
import { useActiveShop, useHydrated } from "@/store";
import { AlertsSection } from "./alerts-section";
import { AreaSection } from "./area-section";
import { DeskProvider, useDesk } from "./desk";
import { EmergencySection } from "./emergency-section";
import { GreetingsSection } from "./greetings-section";
import { HoursSection } from "./hours-section";
import { QuestionsSection } from "./questions-section";
import { SectionList, SectionPicker } from "./section-list";
import { SectionFrame } from "./section-panel";
import { sectionInAddress } from "./use-current-section";
import { ValuesSection } from "./values-section";

const LAYOUT =
  "lg:grid lg:grid-cols-[11.5rem_minmax(0,1fr)] lg:gap-x-6 xl:grid-cols-[13rem_minmax(0,1fr)]";
const STACK = "flex min-w-0 flex-col gap-3.5";

/** About as tall as each section turns out, so the page does not jump when the settings arrive. */
const HEIGHT: Readonly<Record<SettingsSection, string>> = {
  hours: "h-[60rem] @3xl:h-[29rem]",
  greetings: "h-[62rem] @3xl:h-[31rem]",
  questions: "h-[80rem] @3xl:h-[46rem]",
  emergency: "h-[40rem] @3xl:h-[22rem]",
  alerts: "h-[70rem] @3xl:h-[36rem]",
  area: "h-[36rem] @3xl:h-[20rem]",
  values: "h-[50rem] @3xl:h-[34rem]",
};

export function SettingsScreen() {
  const hydrated = useHydrated();
  const { id } = useActiveShop();
  if (!hydrated) return <Blank />;
  return (
    // Another shop is another desk: nothing half typed for one may end up in the next.
    <DeskProvider key={id}>
      <Sections />
    </DeskProvider>
  );
}

function Sections() {
  const { changed, saves, demoCalls, restoreAll } = useDesk();
  const { justSaved, spoken } = useSavedNote(saves);
  const [confirming, setConfirming] = useState(false);
  const play = useRef<HTMLAnchorElement>(null);
  const restored = useRef(false);
  const first = demoCalls[0]?.scenario.id;

  // A link to one section arrived before the sections had their real height.
  useLayoutEffect(() => {
    const section = sectionInAddress();
    if (section) document.getElementById(section)?.scrollIntoView();
  }, []);

  // Restoring everything takes its own button away, so the one next to it gets the focus.
  useEffect(() => {
    if (confirming || !restored.current) return;
    restored.current = false;
    play.current?.focus({ preventScroll: true });
  }, [confirming]);

  return (
    <>
      <Header
        actions={
          <>
            {changed.length > 0 && (
              <Button icon={RotateCcw} onClick={() => setConfirming(true)}>
                Restore everything
              </Button>
            )}
            <ButtonLink
              ref={play}
              variant="primary"
              icon={Play}
              href={first ? `/?scenario=${encodeURIComponent(first)}` : "/"}
            >
              Play a call with these settings
            </ButtonLink>
          </>
        }
      />
      <SectionPicker changed={changed} justSaved={justSaved} />
      <div className={LAYOUT}>
        <SectionList changed={changed} justSaved={justSaved} />
        <div className={STACK}>
          <HoursSection />
          <GreetingsSection />
          <QuestionsSection />
          <EmergencySection />
          <AlertsSection />
          <AreaSection />
          <ValuesSection />
        </div>
      </div>
      <p role="status" className="sr-only">
        {spoken}
      </p>
      <ConfirmDialog
        open={confirming}
        title="Restore the original settings?"
        confirmLabel="Restore settings"
        danger
        onConfirm={() => {
          restored.current = true;
          restoreAll();
        }}
        onClose={() => setConfirming(false)}
      >
        Your hours, texts and prices go back to how they opened.
      </ConfirmDialog>
    </>
  );
}

function Header({ actions }: { actions: ReactNode }) {
  return (
    <PageHeader
      title="Settings"
      description="Change anything here and the next call plays by it."
      actions={actions}
    />
  );
}

/** The screen before the browser has said which shop and which settings are in use. */
function Blank() {
  return (
    <>
      <Header actions={<Skeleton className="h-10 w-72" />} />
      <div className={LAYOUT}>
        <SectionList changed={[]} justSaved={false} />
        <div className={STACK}>
          {SETTINGS_SECTIONS.map((section) => (
            <SectionFrame key={section} section={section}>
              <div className="p-4">
                <Skeleton className={HEIGHT[section]} />
              </div>
            </SectionFrame>
          ))}
        </div>
      </div>
    </>
  );
}

const SHOWN_MS = 2600;
/** Long enough that somebody typing hears it once, at the end, and not after every letter. */
const SPOKEN_AFTER_MS = 900;

/** The word "Saved", on screen for a moment and read out once. */
function useSavedNote(saves: number): { justSaved: boolean; spoken: string } {
  const [seen, setSeen] = useState(saves);
  const [heard, setHeard] = useState(saves);

  useEffect(() => {
    if (saves === 0) return;
    const speak = setTimeout(() => setHeard(saves), SPOKEN_AFTER_MS);
    const settle = setTimeout(() => setSeen(saves), SHOWN_MS);
    return () => {
      clearTimeout(speak);
      clearTimeout(settle);
    };
  }, [saves]);

  const justSaved = seen !== saves;
  return { justSaved, spoken: justSaved && heard === saves ? "Saved" : "" };
}
