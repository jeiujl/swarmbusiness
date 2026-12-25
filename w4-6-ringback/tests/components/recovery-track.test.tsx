// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { RecoveryFunnel } from "@/components/track/recovery-funnel";
import { RecoveryTrack } from "@/components/track/recovery-track";
import { trackStations, trackSummary } from "@/components/track/stations";
import type { RecoveryOutcome, TrackStage } from "@/lib/types";

afterEach(cleanup);

describe("the track in words", () => {
  it.each<[TrackStage | null, RecoveryOutcome | null, string]>([
    ["resolved", "booked", "Missed, texted back, replied, qualified, booked."],
    ["resolved", "quote_sent", "Missed, texted back, replied, qualified, quote sent."],
    ["resolved", "needs_callback", "Missed, texted back, replied, qualified, needs callback."],
    ["resolved", "lost", "Missed, texted back, replied, qualified. Lost."],
    ["texted", "no_reply", "Missed, texted back. No reply."],
    ["replied", "wrong_number", "Missed, texted back, replied. Wrong number."],
    ["replied", null, "Missed, texted back, replied."],
    [null, "answered", "Not a missed call."],
  ])("%s and %s", (stage, outcome, words) => {
    expect(trackSummary(stage, outcome)).toBe(words);
  });
});

describe("the lamps", () => {
  const tones = (stage: TrackStage | null, outcome: RecoveryOutcome | null) =>
    trackStations(stage, outcome).map((station) => station.tone);

  it("light up to the stage reached, red first", () => {
    expect(tones(null, null)).toEqual(["off", "off", "off", "off", "off"]);
    expect(tones("missed", null)).toEqual(["red", "off", "off", "off", "off"]);
    expect(tones("qualified", null)).toEqual(["red", "green", "green", "green", "off"]);
  });

  it.each<[RecoveryOutcome, string, string]>([
    ["booked", "Booked", "green"],
    ["quote_sent", "Quote sent", "blue"],
    ["needs_callback", "Needs callback", "amber"],
    ["lost", "Lost", "off"],
    ["no_reply", "No reply", "off"],
    ["opted_out", "Opted out", "off"],
  ])("end on the outcome: %s", (outcome, label, tone) => {
    expect(trackStations("resolved", outcome).at(-1)).toMatchObject({ label, tone });
  });
});

describe("RecoveryTrack", () => {
  it("reads as one picture in a table row", () => {
    render(<RecoveryTrack size="row" stage="texted" outcome="no_reply" />);
    expect(screen.getByRole("img", { name: "Missed, texted back. No reply." })).toBeTruthy();
  });

  it("draws nothing for a call that was answered, but still says why", () => {
    render(<RecoveryTrack size="row" stage={null} outcome="answered" />);
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByText("Not a missed call.")).toBeTruthy();
  });

  it("marks the station that is live and says which have not happened yet", () => {
    render(
      <RecoveryTrack
        stage="missed"
        outcome={null}
        live="texted"
        times={{ missed: "2026-12-25T19:42:10" }}
      />,
    );
    const stations = screen.getAllByRole("listitem");
    expect(stations[0]?.textContent).toContain("7:42:10 PM");
    expect(stations.map((item) => item.getAttribute("aria-current"))).toEqual([
      null,
      "step",
      null,
      null,
      null,
    ]);
    expect(within(stations[1]!).getByText("Not yet")).toBeTruthy();
  });

  it("does not promise more once the call is over", () => {
    render(<RecoveryTrack stage="texted" outcome="no_reply" />);
    expect(screen.queryByText("Not yet")).toBeNull();
    expect(screen.getAllByText("Never got this far")).toHaveLength(2);
  });
});

describe("RecoveryFunnel", () => {
  const pipes = (container: HTMLElement) =>
    [...container.querySelectorAll<HTMLElement>("[style]")].map((pipe) =>
      pipe.style.getPropertyValue("--flow"),
    );

  it("prints every count, and draws each pipe as a share of the calls missed", () => {
    const { container } = render(
      <RecoveryFunnel
        counts={{ missed: 80, texted: 80, replied: 60, qualified: 40, resolved: 20 }}
        notes={{ replied: "20 never replied" }}
      />,
    );
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "80Missed",
      "80Texted back",
      "60Replied20 never replied",
      "40Qualified",
      "20Booked",
    ]);
    expect(pipes(container)).toEqual([
      "max(2px, 100%)",
      "max(2px, 75%)",
      "max(2px, 50%)",
      "max(2px, 25%)",
    ]);
  });

  it("runs dry in a month with no missed calls", () => {
    const { container } = render(
      <RecoveryFunnel counts={{ missed: 0, texted: 0, replied: 0, qualified: 0, resolved: 0 }} />,
    );
    expect(pipes(container)).toEqual(["0", "0", "0", "0"]);
    expect(container.querySelectorAll(".lamp-lit")).toHaveLength(0);
  });
});
