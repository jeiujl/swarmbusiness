// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Trash2 } from "lucide-react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IconButton } from "@/components/ui/icon-button";
import { Tooltip } from "@/components/ui/tooltip";
import "./support";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const tooltip = () => screen.queryByRole("tooltip");

describe("Tooltip", () => {
  const renderTerm = () => {
    render(
      <Tooltip content="Checked against the last 14 days">
        <button type="button">Duplicate window</button>
      </Tooltip>,
    );
    return screen.getByRole("button", { name: "Duplicate window" });
  };

  it("shows after a short hover and describes its anchor", () => {
    const anchor = renderTerm();
    fireEvent.pointerEnter(anchor, { pointerType: "mouse" });
    wait(100);
    expect(tooltip()).not.toBeInTheDocument();
    wait(200);
    expect(tooltip()).toHaveTextContent("Checked against the last 14 days");
    expect(anchor).toHaveAccessibleDescription("Checked against the last 14 days");
  });

  it("does not show when the pointer only passes over", () => {
    const anchor = renderTerm();
    fireEvent.pointerEnter(anchor, { pointerType: "mouse" });
    wait(100);
    fireEvent.pointerLeave(anchor, { pointerType: "mouse" });
    wait(1000);
    expect(tooltip()).not.toBeInTheDocument();
  });

  it("stays while the pointer moves onto it", () => {
    const anchor = renderTerm();
    fireEvent.pointerEnter(anchor, { pointerType: "mouse" });
    wait(300);
    fireEvent.pointerLeave(anchor, { pointerType: "mouse" });
    wait(50);
    fireEvent.pointerEnter(screen.getByRole("tooltip"), { pointerType: "mouse" });
    wait(1000);
    expect(tooltip()).toBeInTheDocument();
  });

  it("shows at once on keyboard focus, and goes when the focus does", () => {
    const anchor = renderTerm();
    fireEvent.keyDown(document.body, { key: "Tab" });
    act(() => anchor.focus());
    expect(tooltip()).toBeInTheDocument();
    act(() => anchor.blur());
    wait(0);
    expect(tooltip()).not.toBeInTheDocument();
  });

  it("closes on Escape while the pointer is still there", () => {
    const anchor = renderTerm();
    fireEvent.pointerEnter(anchor, { pointerType: "mouse" });
    wait(300);
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(tooltip()).not.toBeInTheDocument();
  });

  it("leaves touch alone, because a finger cannot hover", () => {
    const anchor = renderTerm();
    fireEvent.pointerEnter(anchor, { pointerType: "touch" });
    wait(1000);
    expect(tooltip()).not.toBeInTheDocument();
  });
});

it("IconButton shows its name as a tooltip without saying it twice", () => {
  render(<IconButton icon={Trash2} label="Delete vendor" />);
  const button = screen.getByRole("button", { name: "Delete vendor" });
  fireEvent.pointerEnter(button, { pointerType: "mouse" });
  wait(300);
  expect(tooltip()).toHaveTextContent("Delete vendor");
  expect(button).not.toHaveAttribute("aria-describedby");
});
