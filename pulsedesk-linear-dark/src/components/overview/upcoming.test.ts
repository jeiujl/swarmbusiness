import { describe, expect, it } from "vitest";
import type { Appointment } from "@/lib/types";
import { upcoming } from "./upcoming";

const NOON = new Date(2026, 0, 14, 12).getTime();
const MINUTE = 60_000;

const visit = (id: string, inMinutes: number, status: Appointment["status"] = "confirmed") => ({
  id,
  leadId: null,
  title: "Roof inspection",
  customer: "Dana",
  assigneeId: "kyle",
  startAt: NOON + inMinutes * MINUTE,
  durationMin: 60,
  location: "",
  status,
  bookedBy: "ai" as const,
});

const ids = (visits: Appointment[]) => upcoming(visits, NOON).map(({ id }) => id);

describe("upcoming", () => {
  it("puts the soonest first, whatever order they were booked in", () => {
    expect(ids([visit("late", 300), visit("soon", 30), visit("next", 90)])).toEqual([
      "soon",
      "next",
      "late",
    ]);
  });

  it("keeps a visit that is under way and drops it once it ends", () => {
    expect(ids([visit("under way", -59), visit("over", -60)])).toEqual(["under way"]);
  });

  it("counts a held time, but nothing that is not going ahead", () => {
    const visits = (["held", "done", "no_show", "cancelled"] as const).map((status) =>
      visit(status, 60, status),
    );
    expect(ids(visits)).toEqual(["held"]);
  });
});
