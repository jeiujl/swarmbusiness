// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import "./support";

type Filter = "all" | "review" | "denied";

function Filters({ onValueChange }: { onValueChange: (value: Filter) => void }) {
  const [value, setValue] = useState<Filter>("all");
  return (
    <Segmented
      label="Decision"
      options={[
        { value: "all", label: "All", count: 64 },
        { value: "review", label: "Needed a person", disabled: true },
        { value: "denied", label: "Denied" },
      ]}
      value={value}
      onValueChange={(next) => {
        setValue(next);
        onValueChange(next);
      }}
    />
  );
}

describe("Segmented", () => {
  it("is one named group of radio buttons with one chosen", () => {
    render(<Filters onValueChange={vi.fn()} />);
    expect(screen.getByRole("radiogroup", { name: "Decision" })).toBeInTheDocument();
    expect(screen.getAllByRole("radio").map((radio) => (radio as HTMLInputElement).checked)).toEqual([true, false, false]);
    expect(screen.getByRole("radio", { name: "All 64" })).toBeChecked();
  });

  it("is entered once with Tab, and the arrow keys move the choice past disabled options", async () => {
    const onValueChange = vi.fn();
    render(
      <>
        <Filters onValueChange={onValueChange} />
        <button type="button">After</button>
      </>,
    );
    await userEvent.tab();
    expect(screen.getByRole("radio", { name: "All 64" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(onValueChange).toHaveBeenLastCalledWith("denied");
    expect(screen.getByRole("radio", { name: "Denied" })).toBeChecked();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "After" })).toHaveFocus();
  });

  it("shares a name within a group and not between groups, which is what makes the browser treat it as one", () => {
    render(
      <>
        <Filters onValueChange={vi.fn()} />
        <Filters onValueChange={vi.fn()} />
      </>,
    );
    const names = screen.getAllByRole<HTMLInputElement>("radio").map((radio) => radio.name);
    expect(names[0]).not.toBe("");
    expect(new Set(names.slice(0, 3)).size).toBe(1);
    expect(new Set(names).size).toBe(2);
  });

  it("changes on a click on the label, and not when that option is disabled", async () => {
    const onValueChange = vi.fn();
    render(<Filters onValueChange={onValueChange} />);
    await userEvent.click(screen.getByText("Needed a person"));
    expect(onValueChange).not.toHaveBeenCalled();
    await userEvent.click(screen.getByText("Denied"));
    expect(onValueChange.mock.calls).toEqual([["denied"]]);
  });
});

describe("Switch", () => {
  it("is a switch with a name, and turns on and off by click and by Space", async () => {
    const onCheckedChange = vi.fn();
    const { rerender } = render(<Switch label="Light panels" checked={false} onCheckedChange={onCheckedChange} />);
    const control = screen.getByRole("switch", { name: "Light panels" });
    expect(control).not.toBeChecked();
    await userEvent.click(screen.getByText("Light panels"));
    expect(onCheckedChange).toHaveBeenLastCalledWith(true);

    rerender(<Switch label="Light panels" checked onCheckedChange={onCheckedChange} />);
    expect(control).toBeChecked();
    control.focus();
    await userEvent.keyboard(" ");
    expect(onCheckedChange).toHaveBeenLastCalledWith(false);
  });

  it("keeps its name when the label is hidden", () => {
    render(<Switch label="Transaction limit" checked hideLabel onCheckedChange={vi.fn()} />);
    expect(screen.getByRole("switch", { name: "Transaction limit" })).toBeChecked();
  });

  it("does not change while disabled", async () => {
    const onCheckedChange = vi.fn();
    render(<Switch label="Light panels" checked={false} disabled onCheckedChange={onCheckedChange} />);
    await userEvent.click(screen.getByRole("switch"));
    expect(onCheckedChange).not.toHaveBeenCalled();
  });
});

describe("Checkbox", () => {
  it("reads its hint as a description, not as part of its name", async () => {
    const onCheckedChange = vi.fn();
    const hint = "Saturday and Sunday count as off hours.";
    render(<Checkbox label="Weekdays only" hint={hint} checked onCheckedChange={onCheckedChange} />);
    const box = screen.getByRole("checkbox", { name: /^Weekdays only/ });
    expect(box).toHaveAccessibleDescription("Saturday and Sunday count as off hours.");
    await userEvent.click(box);
    expect(onCheckedChange).toHaveBeenCalledExactlyOnceWith(false);
  });

  it("shows when only some of what it stands for is on", () => {
    render(<Checkbox label="All categories" mixed checked={false} onCheckedChange={vi.fn()} />);
    expect(screen.getByRole("checkbox", { name: "All categories" })).toBePartiallyChecked();
  });
});

it("Select reports the value, not the event", async () => {
  const onValueChange = vi.fn();
  render(
    <Field label="Category">
      <Select
        options={[
          { value: "saas", label: "Software" },
          { value: "cloud", label: "Cloud" },
        ]}
        value="saas"
        onValueChange={onValueChange}
      />
    </Field>,
  );
  await userEvent.selectOptions(screen.getByRole("combobox", { name: "Category" }), "Cloud");
  expect(onValueChange).toHaveBeenCalledExactlyOnceWith("cloud");
});
