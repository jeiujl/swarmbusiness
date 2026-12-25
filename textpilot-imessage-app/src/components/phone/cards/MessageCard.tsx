"use client";

import { useState } from "react";
import type { Card, SimTime } from "@/lib/sim/types";
import { Agenda } from "./Agenda";
import { Briefing } from "./Briefing";
import { Event } from "./Event";
import { Facts } from "./Facts";
import { Fare } from "./Fare";
import { Link } from "./Link";
import { Outbound } from "./Outbound";
import { Patched, useTurns } from "./parts";
import { Prep } from "./Prep";
import { Reminder } from "./Reminder";
import { Reservation } from "./Reservation";
import { Split } from "./Split";
import { Tracking } from "./Tracking";
import "./cards.css";

/**
 * One card, in the thread or anywhere else. It is patched in place: the same
 * element goes from "Holding" to "Booked", so what changed can be seen changing.
 */
export function MessageCard({ card, now, tail = false }: { card: Card; now: SimTime; tail?: boolean }) {
  const [arrived] = useState(card);
  const state = "state" in card ? card.state : undefined;
  const turned = useTurns(state) > 0;
  return (
    <Patched value={card !== arrived}>
      <div className="phone-card" data-card={card.kind} data-state={state} data-turned={turned || undefined} data-tail={tail} data-shape="">
        <Inside card={card} now={now} />
      </div>
    </Patched>
  );
}

function Inside({ card, now }: { card: Card; now: SimTime }) {
  switch (card.kind) {
    case "reservation":
      return <Reservation card={card} now={now} />;
    case "fare":
      return <Fare card={card} />;
    case "split":
      return <Split card={card} />;
    case "outbound":
      return <Outbound card={card} />;
    case "briefing":
      return <Briefing card={card} now={now} />;
    case "agenda":
      return <Agenda card={card} now={now} />;
    case "tracking":
      return <Tracking card={card} />;
    case "prep":
      return <Prep card={card} now={now} />;
    case "event":
      return <Event card={card} now={now} />;
    case "reminder":
      return <Reminder card={card} now={now} />;
    case "facts":
      return <Facts card={card} />;
    case "link":
      return <Link card={card} />;
  }
}
