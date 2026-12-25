"use client";

import { XIcon } from "@phosphor-icons/react/X";
import { useEffect, useRef, useState } from "react";
import { sim, useSim, type DrawerSection } from "@/lib/sim/store";
import { Count } from "./Count";
import { Float } from "./Float";
import { startLive, type EdgeNote, type Holder, type Live } from "./live";
import { Section } from "./Section";
import { Automations } from "./sections/Automations";
import { Calendar } from "./sections/Calendar";
import { Connections } from "./sections/Connections";
import { Nudges } from "./sections/Nudges";
import { Remembers } from "./sections/Remembers";
import { ToDo } from "./sections/ToDo";
import { agenda, isTheirs, nudgeView, rules } from "./view";
import "./drawer.css";

/** Everything it knows, on one page. The tray and the sheet both hold this. */
export function CompanionPanel({
  titleId,
  active,
  section = "memory",
  wait = 0,
  holder,
  onClose,
}: {
  titleId: string;
  /** This is the one the visitor can see. */
  active: boolean;
  /** Where to open it. The first section is simply the top of the page. */
  section?: DrawerSection;
  /** How long it takes to come out. Nothing is pointed at before then. */
  wait?: number;
  /** For a holder that can be partly off screen. */
  holder?: Holder;
  onClose: () => void;
}) {
  const facts = useSim((s) => s.world.memories.length);
  const nudges = useSim((s) => nudgeView(s.world).live);
  const events = useSim((s) => agenda(s.world).live);
  const tasks = useSim((s) => s.world.tasks.filter((t) => !t.done).length);
  const running = useSim((s) => rules(s.world).filter((r) => r.on).length);
  const theirs = useSim(({ world: w }) => [w.memories, w.nudges, w.events, w.tasks].some((all) => all.some(isTheirs)));

  const frame = useRef<HTMLDivElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const live = useRef<Live>(null);
  const [note, setNote] = useState<EdgeNote | null>(null);

  useEffect(() => {
    const it = startLive({ frame: frame.current!, scroller: scroll.current!, page: page.current!, tell: setNote, holder });
    live.current = it;
    return () => it.stop();
  }, [holder]);

  useEffect(() => live.current?.setActive(active, wait), [active, wait, holder]);

  useEffect(() => {
    // Going to one row takes care of the section it's in.
    if (active && section !== "memory" && sim().focus?.on !== "item") live.current?.goToSection(section);
  }, [active, section]);

  const focus = useSim((s) => (s.focus?.on === "item" ? s.focus : null));
  useEffect(() => {
    if (!active || !focus) return;
    live.current?.goTo(focus.id, { open: true });
    sim().clearFocus();
  }, [active, focus]);

  return (
    <div className="drawer-panel">
      <div ref={frame} className="drawer-frame">
        <div ref={scroll} className="drawer-scroll">
          <div ref={page} className="drawer-page">
            <header className="drawer-top">
              <h2 id={titleId} className="drawer-title font-display">
                What it{" "}
                <span className="drawer-title-end">
                  remembers <Count n={facts} of="memory" />
                </span>
              </h2>
              <p className="drawer-lede">
                {theirs ? "The marked lines are yours. Open one to see why." : "Sample notes to start with. Text it and yours land here."}
              </p>
            </header>
            <Section name="memory" title="Remembers" count={facts}>
              <Remembers />
            </Section>
            <Section name="nudges" title="Nudges" count={nudges}>
              <Nudges />
            </Section>
            <Section name="calendar" title="Calendar" count={events}>
              <Calendar />
            </Section>
            <Section name="tasks" title="To do" count={tasks}>
              <ToDo />
            </Section>
            <Section name="automations" title="Automations" count={running}>
              <Automations />
            </Section>
            <Section name="connections" title="Connections">
              <Connections />
            </Section>
          </div>
        </div>
        <button type="button" className="drawer-close glass" aria-label="Close" onClick={onClose}>
          <XIcon size={14} weight="bold" aria-hidden="true" />
        </button>
        <div className="drawer-foot">
          <Float note={note} onGo={(id) => live.current?.goTo(id)} />
        </div>
      </div>
    </div>
  );
}
