import { draftId } from "../text";
import type { CalendarInput, CalendarPlan } from "../types";

// STUB: replaced by the Audit & Drafts Engine.
export function planCalendar({ startDate }: CalendarInput): CalendarPlan {
  return { id: draftId("calendar", startDate), entries: [], formats: {}, goals: {}, notes: [] };
}
