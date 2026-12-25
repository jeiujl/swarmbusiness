// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConfirmDialog, Drawer } from "@/components/ui/dialog";

afterEach(cleanup);

describe("ConfirmDialog", () => {
  const ask = () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    render(
      <ConfirmDialog
        open
        title="Reset the demo?"
        confirmLabel="Reset demo"
        danger
        onConfirm={onConfirm}
        onClose={onClose}
      >
        Everything goes back to how it opened.
      </ConfirmDialog>,
    );
    return { onConfirm, onClose };
  };

  it("is named by its question and starts on the safe answer", () => {
    ask();
    expect(screen.getByRole("dialog", { name: "Reset the demo?" })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Keep it" }));
  });

  it("acts only on the confirming button, and closes either way", () => {
    const { onConfirm, onClose } = ask();
    fireEvent.click(screen.getByRole("button", { name: "Keep it" }));
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Reset demo" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe("Drawer", () => {
  it("keeps what it showed while it slides away", () => {
    const onClose = vi.fn();
    const { rerender, container } = render(
      <Drawer open onClose={onClose} title="Burst pipe, Priya">
        42 Fairholt Cres
      </Drawer>,
    );
    rerender(<Drawer open={false} onClose={onClose} title={null} />);
    expect(container.querySelector("dialog")?.hasAttribute("open")).toBe(false);
    expect(container.textContent).toContain("42 Fairholt Cres");
  });

  it("closes on a press outside the sheet, not on one inside it", () => {
    const onClose = vi.fn();
    render(
      <Drawer open onClose={onClose} title="Burst pipe, Priya">
        42 Fairholt Cres
      </Drawer>,
    );
    const inside = screen.getByText("42 Fairholt Cres");
    fireEvent.pointerDown(inside);
    fireEvent.click(inside);
    expect(onClose).not.toHaveBeenCalled();
    const outside = screen.getByRole("dialog");
    fireEvent.pointerDown(outside);
    fireEvent.click(outside);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes when the browser closes it, but not on old news about a window that is open again", () => {
    const onClose = vi.fn();
    render(<Drawer open onClose={onClose} title="Burst pipe, Priya" />);
    const drawer = screen.getByRole("dialog");
    // React runs effects twice in development. The window closes, opens, and only then hears about it.
    fireEvent(drawer, new Event("close"));
    expect(onClose).not.toHaveBeenCalled();
    drawer.removeAttribute("open");
    fireEvent(drawer, new Event("close"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
