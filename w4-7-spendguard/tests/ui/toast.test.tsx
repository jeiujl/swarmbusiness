// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LiveRegion } from "@/components/ui/announcer";
import { Drawer } from "@/components/ui/drawer";
import { toast, Toaster, type ToastInput } from "@/components/ui/toast";
import "./support";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  // Lets every message run out, so that none is left over for the next test.
  act(() => vi.advanceTimersByTime(60_000));
  vi.useRealTimers();
});

const show = (input: ToastInput) => act(() => toast(input));
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe("toast", () => {
  it("shows a message, reads it out politely, and goes away after five seconds", () => {
    render(
      <>
        <LiveRegion />
        <Toaster />
      </>,
    );
    show({ title: "Purchase approved", detail: "Tokenquay, $4,800.00.", decision: "APPROVE" });
    const shown = screen.getByRole("region", { name: "Notifications" });
    expect(within(shown).getByText("Purchase approved")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Purchase approved. Tokenquay, $4,800.00.");
    wait(4_900);
    expect(shown).toBeInTheDocument();
    wait(200);
    expect(shown).not.toBeInTheDocument();
  });

  it("waits while the pointer is on it", () => {
    render(<Toaster />);
    show({ title: "Vendor blocked" });
    const message = screen.getByText("Vendor blocked");
    wait(4_000);
    fireEvent.pointerEnter(message);
    wait(20_000);
    expect(message).toBeInTheDocument();
    fireEvent.pointerLeave(message);
    wait(1_100);
    expect(message).not.toBeInTheDocument();
  });

  it("runs its action once and closes", () => {
    render(<Toaster />);
    const onClick = vi.fn();
    show({ title: "Policy published", action: { label: "Open the audit log", onClick } });
    fireEvent.click(screen.getByRole("button", { name: "Open the audit log" }));
    expect(onClick).toHaveBeenCalledOnce();
    expect(screen.queryByText("Policy published")).not.toBeInTheDocument();
  });

  it("can be dismissed", () => {
    render(<Toaster />);
    show({ title: "Agent frozen" });
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByText("Agent frozen")).not.toBeInTheDocument();
  });

  it("keeps only the three newest", () => {
    render(<Toaster />);
    for (const title of ["One", "Two", "Three", "Four"]) show({ title });
    expect(screen.queryByText("One")).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Dismiss" })).toHaveLength(3);
  });

  it("moves into an open drawer, because everything behind it is out of reach", () => {
    const { rerender } = render(
      <>
        <Toaster />
        <Drawer open onClose={() => undefined} title="Request">
          Details
        </Drawer>
      </>,
    );
    show({ title: "Purchase denied" });
    const drawer = screen.getByRole("dialog", { name: "Request" });
    expect(within(drawer).getByRole("region", { name: "Notifications" })).toHaveTextContent("Purchase denied");
    rerender(
      <>
        <Toaster />
        <Drawer open={false} onClose={() => undefined} title="Request">
          Details
        </Drawer>
      </>,
    );
    expect(within(drawer).queryByRole("region", { name: "Notifications", hidden: true })).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Notifications" })).toHaveTextContent("Purchase denied");
  });
});
