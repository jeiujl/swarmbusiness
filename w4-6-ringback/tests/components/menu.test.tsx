// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Button } from "@/components/ui/button";
import { Menu } from "@/components/ui/menu";

const assign = vi.fn();

beforeEach(() => {
  assign.mockClear();
  render(
    <Menu
      label="Assign a tech"
      items={[
        { label: "Marco D.", checked: false, onSelect: () => assign("Marco D.") },
        { label: "Devon K.", checked: true, onSelect: () => assign("Devon K.") },
        { label: "Priti S.", checked: false, disabled: true, onSelect: () => assign("Priti S.") },
        "divider",
        { label: "Owen B.", checked: false, onSelect: () => assign("Owen B.") },
      ]}
    >
      {(trigger) => <Button {...trigger}>Assign a tech</Button>}
    </Menu>,
  );
});

afterEach(cleanup);

const button = () => screen.getByRole("button", { name: "Assign a tech" });
const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
const focused = () => document.activeElement?.textContent;

describe("Menu", () => {
  it("opens on the choice that is already made", () => {
    fireEvent.click(button());
    expect(button().getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("menu", { name: "Assign a tech" })).toBeTruthy();
    expect(focused()).toBe("Devon K.");
  });

  it("moves with the arrows, skips what is disabled and wraps around", () => {
    fireEvent.keyDown(button(), { key: "ArrowDown" });
    press("ArrowDown");
    expect(focused()).toBe("Owen B.");
    press("ArrowDown");
    expect(focused()).toBe("Marco D.");
    press("ArrowUp");
    expect(focused()).toBe("Owen B.");
    press("Home");
    expect(focused()).toBe("Marco D.");
  });

  it("jumps to a name by its first letter", () => {
    fireEvent.click(button());
    press("o");
    expect(focused()).toBe("Owen B.");
  });

  it("picks one, closes and goes back to the button", () => {
    fireEvent.click(button());
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Marco D." }));
    expect(assign).toHaveBeenCalledExactlyOnceWith("Marco D.");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(button());
  });

  it("does nothing for a tech who is off", () => {
    fireEvent.click(button());
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Priti S." }));
    expect(assign).not.toHaveBeenCalled();
    expect(screen.getByRole("menu")).toBeTruthy();
  });

  it("closes on Escape or a press outside", () => {
    fireEvent.click(button());
    press("Escape");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(button());
    fireEvent.click(button());
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("menu")).toBeNull();
  });
});
