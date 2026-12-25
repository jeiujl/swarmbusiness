// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PaneBody } from "@/components/ui/pane";
import "./support";

/** jsdom has no layout and no stylesheet, so the test says how tall the content is, how much shows, and that it scrolls. */
const SCROLLS = { overflowY: "auto" } as const;

function layout(scrollHeight: number, clientHeight: number) {
  vi.spyOn(Element.prototype, "scrollHeight", "get").mockReturnValue(scrollHeight);
  vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(clientHeight);
}

describe("PaneBody", () => {
  beforeEach(() => layout(900, 400));
  afterEach(() => vi.restoreAllMocks());

  it("can be reached and scrolled from the keyboard when nothing in it takes the focus", () => {
    render(
      <PaneBody data-testid="body" style={SCROLLS}>
        The statement
      </PaneBody>,
    );
    expect(screen.getByTestId("body")).toHaveAttribute("tabindex", "0");
  });

  it("adds no stop of its own when something in it does", () => {
    render(
      <PaneBody data-testid="body" style={SCROLLS}>
        <a href="/audit">Audit log</a>
      </PaneBody>,
    );
    expect(screen.getByTestId("body")).not.toHaveAttribute("tabindex");
  });

  it("adds none when everything shows", () => {
    layout(300, 400);
    render(
      <PaneBody data-testid="body" style={SCROLLS}>
        The statement
      </PaneBody>,
    );
    expect(screen.getByTestId("body")).not.toHaveAttribute("tabindex");
  });

  it("adds none on a phone, where the page scrolls and not the pane", () => {
    render(<PaneBody data-testid="body">The statement</PaneBody>);
    expect(screen.getByTestId("body")).not.toHaveAttribute("tabindex");
  });
});
