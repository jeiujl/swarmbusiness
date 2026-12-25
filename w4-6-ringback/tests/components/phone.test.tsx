// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PhoneFrame } from "@/components/phone/phone-frame";
import { Thread } from "@/components/phone/thread";
import { Transcript } from "@/components/phone/transcript";
import type { ThreadMessage } from "@/lib/types";

afterEach(cleanup);

const at = "2026-12-25T19:42:41";
const thread: ThreadMessage[] = [
  { id: "1", from: "system", text: "Call at 7:42 PM, no answer", at },
  { id: "2", from: "ringback", text: "Sorry we missed you. What’s going on?", at },
  {
    id: "3",
    from: "caller",
    text: "Pipe BURST, not flooding yet",
    at,
    keywords: ["burst", "flood"],
  },
  { id: "4", from: "ringback", text: "Marco can be there at 8:30 PM, job NL-4131.", at },
  { id: "5", from: "caller", text: "", at, photo: "Water under the kitchen sink" },
];

describe("a conversation", () => {
  it("always carries the simulation label, in the phone and out of it", () => {
    render(
      <PhoneFrame time={at} title="Northline Plumbing & Drain">
        <Thread messages={thread} />
      </PhoneFrame>,
    );
    expect(screen.getByText("Simulated conversations — demo.")).toBeTruthy();
    cleanup();
    render(<Transcript messages={thread} callerName="Priya" />);
    expect(screen.getByText("Simulated conversations — demo.")).toBeTruthy();
  });

  it("is a polite log that names both sides", () => {
    render(<Thread messages={thread} callerName="Priya" />);
    const log = screen.getByRole("log", { name: "Text conversation with Priya" });
    expect(log.getAttribute("aria-live")).toBe("polite");
    expect(screen.getAllByText("RingBack:")).toHaveLength(2);
    expect(screen.getAllByText("Priya:")).toHaveLength(2);
  });

  it("lights up the words that made it urgent, not the ones that ruled it out", () => {
    const { container } = render(<Thread messages={thread} />);
    const marks = [...container.querySelectorAll("mark")].map((mark) => mark.textContent);
    expect(marks).toEqual(["BURST"]);
    expect(container.textContent).toContain("Pipe BURST, not flooding yet");
  });

  it("keeps the words whole when it protects a time or a job number from splitting", () => {
    const { container } = render(<Thread messages={thread} />);
    expect(container.textContent).toContain("Marco can be there at 8:30 PM, job NL-4131.");
  });

  it("describes a photo instead of only drawing one", () => {
    render(<Thread messages={thread} />);
    expect(screen.getByRole("figure").textContent).toBe("Photo: Water under the kitchen sink");
  });
});
