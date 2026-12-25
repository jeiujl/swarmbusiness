import type { Pass, Said } from "../reply";
import type { Ask, ScenarioId, Step, World } from "../types";
import { parseWhen } from "../when";
import { answerBriefing, briefing } from "./briefing";
import { answerCall, answerMove, call } from "./call";
import { answerBooked, answerTable, table } from "./dinner";
import { answerFare, answerTicket, fare } from "./flight";
import { answerOutbound } from "./outbound";
import { answerPackage, parcel } from "./parcel";
import { answerReceipt, receipt } from "./receipt";

/*
 * The six presets, one file each, and what can be said back to them. A file
 * holds what TextPilot says, the vocabulary that keeps a reply on its subject,
 * and what happens on a yes. How a yes is recognised is in ../reply.ts.
 */

export { agendaItems, dailyBriefing, freeSlot, holdTwenty, weatherFor } from "./briefing";
export { moveCall } from "./call";
export { bookingCard, table } from "./dinner";
export { cancelFlight } from "./flight";
export { afterSending, draft, dueToSend, lastBody, stopSending, subjectOf } from "./outbound";
export { parcelNews } from "./parcel";
export { askForReceipt, paidYet } from "./receipt";

export function runScenario(w: World, id: ScenarioId): Step[] {
  switch (id) {
    case "dinner":
      return table(w, { party: 4, when: parseWhen("Friday", w.now), scenario: true });
    case "flight":
      return fare(w);
    case "receipt":
      return receipt(w);
    case "briefing":
      return briefing(w);
    case "package":
      return parcel(w);
    case "call":
      return call(w);
  }
}

/** What a text says back to one of these questions. Null means it wasn't an answer. */
export function answerScenario(w: World, a: Ask, s: Said, pass: Pass): Step[] | null {
  switch (a.id) {
    case "table":
      return answerTable(w, a, s, pass);
    case "table-done":
      return answerBooked(w, a, s, pass);
    case "outbound":
      return (a.then === "move-call" && pass === "now" ? answerMove(w, s) : null) ?? answerOutbound(w, a, s, pass);
    case "fare":
      return answerFare(w, a, s, pass);
    case "fare-done":
      return answerTicket(w, s, pass);
    case "receipt":
      return answerReceipt(w, a, s, pass);
    case "briefing":
      return answerBriefing(w, a, s, pass);
    case "package":
      return answerPackage(w, s, pass);
    case "call":
      return answerCall(w, a, s, pass);
    default:
      return null;
  }
}
