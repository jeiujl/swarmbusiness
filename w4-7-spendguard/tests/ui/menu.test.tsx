// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button } from "@/components/ui/button";
import { Menu, MenuChoice, MenuItem, MenuLabel } from "@/components/ui/menu";
import "./support";

function renderScenarios() {
  const chosen = vi.fn();
  render(
    <>
      <Menu label="Scenarios" trigger={<Button>Scenarios</Button>}>
        <MenuLabel>Send a request that</MenuLabel>
        <MenuItem onSelect={() => chosen("duplicate")}>Repeats an order</MenuItem>
        <MenuItem onSelect={() => chosen("split")} description="Three orders in four hours">
          Splits a purchase
        </MenuItem>
        <MenuItem onSelect={() => chosen("frozen")} disabled>
          Comes from a frozen agent
        </MenuItem>
        <MenuItem onSelect={() => chosen("spoof")}>Spoofs a vendor</MenuItem>
      </Menu>
      <button type="button">After</button>
    </>,
  );
  return { chosen, trigger: screen.getByRole("button", { name: "Scenarios" }) };
}

const item = (name: RegExp) => screen.getByRole("menuitem", { name });

describe("Menu", () => {
  it("opens on its first item and tells the button about it", async () => {
    const { trigger } = renderScenarios();
    expect(trigger).toHaveAttribute("aria-haspopup", "menu");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(trigger).toHaveAttribute("aria-controls", screen.getByRole("menu", { name: "Scenarios" }).id);
    expect(item(/Repeats/)).toHaveFocus();
  });

  it("moves with the arrow keys, wraps around, and passes over disabled items", async () => {
    const { trigger } = renderScenarios();
    trigger.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(item(/Repeats/)).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(item(/Spoofs/)).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(item(/Repeats/)).toHaveFocus();
    await userEvent.keyboard("{ArrowUp}");
    expect(item(/Spoofs/)).toHaveFocus();
    await userEvent.keyboard("{Home}");
    expect(item(/Repeats/)).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(item(/Spoofs/)).toHaveFocus();
  });

  it("opens on its last item with the up arrow", async () => {
    const { trigger } = renderScenarios();
    trigger.focus();
    await userEvent.keyboard("{ArrowUp}");
    expect(item(/Spoofs/)).toHaveFocus();
  });

  it("finds an item by its first letters", async () => {
    const { trigger } = renderScenarios();
    await userEvent.click(trigger);
    await userEvent.keyboard("sp");
    // "s" lands on Splits, and "sp" still matches it.
    expect(item(/Splits/)).toHaveFocus();
    await userEvent.keyboard("o");
    expect(item(/Spoofs/)).toHaveFocus();
  });

  it("closes, hands the focus back, and then does what was chosen", async () => {
    const { chosen, trigger } = renderScenarios();
    chosen.mockImplementation(() => expect(trigger).toHaveFocus());
    await userEvent.click(trigger);
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(chosen).toHaveBeenCalledExactlyOnceWith("split");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("does nothing for a disabled item, and stays open", async () => {
    const { chosen, trigger } = renderScenarios();
    await userEvent.click(trigger);
    await userEvent.click(item(/frozen/));
    expect(item(/frozen/)).toHaveAttribute("aria-disabled", "true");
    expect(chosen).not.toHaveBeenCalled();
    expect(screen.getByRole("menu")).toBeInTheDocument();
  });

  it("closes on Escape and returns the focus", async () => {
    const { trigger } = renderScenarios();
    await userEvent.click(trigger);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("closes on Tab and moves on to the next control", async () => {
    const { trigger } = renderScenarios();
    await userEvent.click(trigger);
    await userEvent.tab();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "After" })).toHaveFocus();
  });

  it("closes on a click outside, and on a second click on its button", async () => {
    const { trigger } = renderScenarios();
    await userEvent.click(trigger);
    await userEvent.click(screen.getByRole("button", { name: "After" }));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    await userEvent.click(trigger);
    await userEvent.click(trigger);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });
});

it("a menu of choices opens on the current one", async () => {
  render(
    <Menu label="Period" trigger={<Button>December</Button>}>
      <MenuChoice checked={false} onSelect={vi.fn()}>
        November
      </MenuChoice>
      <MenuChoice checked onSelect={vi.fn()}>
        December
      </MenuChoice>
    </Menu>,
  );
  await userEvent.click(screen.getByRole("button", { name: "December" }));
  expect(screen.getByRole("menuitemradio", { name: "December", checked: true })).toHaveFocus();
  expect(screen.getByRole("menuitemradio", { name: "November", checked: false })).toBeInTheDocument();
});
