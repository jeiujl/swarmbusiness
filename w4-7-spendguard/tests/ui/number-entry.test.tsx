// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { LiveRegion } from "@/components/ui/announcer";
import { Field } from "@/components/ui/field";
import { InlineMoney, InlineNumber, InlineSelect } from "@/components/ui/inline-input";
import { MoneyInput, type MoneyInputProps, NumberInput, type NumberInputProps } from "@/components/ui/number-input";
import "./support";

/** Keeps the committed value, as a screen would, and reports every commit. */
function MoneyField({ start, onCommit, ...rest }: { start: number | null } & Omit<MoneyInputProps, "valueCents">) {
  const [value, setValue] = useState(start);
  return (
    <>
      <Field label="Review above">
        <MoneyInput
          {...rest}
          valueCents={value}
          onCommit={(cents) => {
            setValue(cents);
            onCommit(cents);
          }}
        />
      </Field>
      <LiveRegion />
    </>
  );
}

function NumberField({ start, onCommit, ...rest }: { start: number | null } & Omit<NumberInputProps, "value">) {
  const [value, setValue] = useState(start);
  return (
    <Field label="Look back">
      <NumberInput
        {...rest}
        value={value}
        onCommit={(next) => {
          setValue(next);
          onCommit(next);
        }}
      />
    </Field>
  );
}

const input = () => screen.getByRole<HTMLInputElement>("spinbutton");

describe("MoneyInput", () => {
  it("commits what was typed on Enter, once, and shows it in the usual form", async () => {
    const onCommit = vi.fn();
    render(<MoneyField start={5_000_00} onCommit={onCommit} />);
    expect(input()).toHaveValue("$5,000");
    // Entering the field selects its text, so typing replaces it.
    await userEvent.tab();
    await userEvent.keyboard("4.8k");
    expect(onCommit).not.toHaveBeenCalled();
    await userEvent.keyboard("{Enter}");
    await userEvent.tab();
    expect(onCommit.mock.calls).toEqual([[4_800_00]]);
    expect(input()).toHaveValue("$4,800");
  });

  it("commits on leaving the field", async () => {
    const onCommit = vi.fn();
    render(<MoneyField start={5_000_00} onCommit={onCommit} />);
    await userEvent.tab();
    await userEvent.keyboard("1234.5");
    await userEvent.tab();
    expect(onCommit.mock.calls).toEqual([[1_234_50]]);
    expect(input()).toHaveValue("$1,234.50");
  });

  it("does not commit when nothing changed", async () => {
    const onCommit = vi.fn();
    render(<MoneyField start={5_000_00} onCommit={onCommit} />);
    await userEvent.tab();
    await userEvent.keyboard("5000{Enter}");
    await userEvent.tab();
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("stops at the ends of its range, and says so", async () => {
    const onCommit = vi.fn();
    render(<MoneyField start={5_000_00} onCommit={onCommit} minCents={100_00} maxCents={25_000_00} />);
    await userEvent.tab();
    await userEvent.keyboard("90000{Enter}");
    expect(onCommit).toHaveBeenLastCalledWith(25_000_00);
    expect(screen.getByRole("status")).toHaveTextContent("The largest allowed is $25,000. Set to $25,000.");
    await userEvent.clear(input());
    await userEvent.keyboard("5{Enter}");
    expect(onCommit).toHaveBeenLastCalledWith(100_00);
    expect(screen.getByRole("status")).toHaveTextContent("The smallest allowed is $100. Set to $100.");
  });

  it("puts the last amount back when the text is not one, and says so", async () => {
    const onCommit = vi.fn();
    render(<MoneyField start={5_000_00} onCommit={onCommit} />);
    await userEvent.tab();
    await userEvent.keyboard("lots{Enter}");
    expect(input()).toHaveValue("$5,000");
    expect(onCommit).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent('"lots" cannot be used here. Kept $5,000.');
  });

  it("drops the draft on Escape", async () => {
    const onCommit = vi.fn();
    render(<MoneyField start={5_000_00} onCommit={onCommit} />);
    await userEvent.tab();
    await userEvent.keyboard("77{Escape}");
    expect(input()).toHaveValue("$5,000");
    await userEvent.tab();
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("steps with the arrow keys to round amounts, ten times as far with Shift or Page keys", async () => {
    const onCommit = vi.fn();
    render(<MoneyField start={4_950_00} onCommit={onCommit} />);
    await userEvent.tab();
    await userEvent.keyboard("{ArrowUp}{ArrowUp}{ArrowDown}{PageUp}{Shift>}{ArrowDown}{/Shift}");
    expect(onCommit.mock.calls.flat()).toEqual([5_000_00, 5_100_00, 5_000_00, 6_000_00, 5_000_00]);
  });

  it("does not step past the end of the range", async () => {
    const onCommit = vi.fn();
    render(<MoneyField start={24_950_00} onCommit={onCommit} maxCents={25_000_00} />);
    await userEvent.tab();
    await userEvent.keyboard("{ArrowUp}{ArrowUp}{PageUp}");
    expect(onCommit.mock.calls).toEqual([[25_000_00]]);
  });

  it("can be empty only when the screen allows it", async () => {
    const onClear = vi.fn();
    const { unmount } = render(<MoneyField start={5_000_00} onCommit={vi.fn()} onClear={onClear} />);
    await userEvent.clear(input());
    await userEvent.tab();
    expect(onClear).toHaveBeenCalledOnce();
    unmount();

    render(<MoneyField start={5_000_00} onCommit={vi.fn()} />);
    await userEvent.clear(input());
    await userEvent.tab();
    expect(input()).toHaveValue("$5,000");
  });

  it("starts empty with no value", () => {
    render(<MoneyField start={null} onCommit={vi.fn()} />);
    expect(input()).toHaveValue("");
    expect(input()).not.toHaveAttribute("aria-valuenow");
  });

  it("tells assistive technology its amount and range", () => {
    render(<MoneyField start={5_000_00} onCommit={vi.fn()} minCents={100_00} maxCents={25_000_00} />);
    expect(input()).toHaveAccessibleName("Review above");
    expect(input()).toHaveAttribute("aria-valuetext", "$5,000");
    expect(input()).toHaveAttribute("aria-valuemin", String(100_00));
    expect(input()).toHaveAttribute("aria-valuemax", String(25_000_00));
  });
});

describe("NumberInput", () => {
  it("reads a number with its unit and stays in range", async () => {
    const onCommit = vi.fn();
    render(<NumberField start={14} onCommit={onCommit} min={1} max={90} unit="days" />);
    await userEvent.tab();
    await userEvent.keyboard("30 days{Enter}");
    await userEvent.clear(input());
    await userEvent.keyboard("400{Enter}");
    expect(onCommit.mock.calls).toEqual([[30], [90]]);
    expect(input()).toHaveValue("90");
  });

  it("turns down a fraction instead of rounding it", async () => {
    const onCommit = vi.fn();
    render(<NumberField start={14} onCommit={onCommit} />);
    await userEvent.tab();
    await userEvent.keyboard("3.5{Enter}");
    expect(onCommit).not.toHaveBeenCalled();
    expect(input()).toHaveValue("14");
  });
});

describe("blanks in a sentence", () => {
  it("InlineMoney commits on blur and is as wide as its text", async () => {
    const onCommit = vi.fn();
    render(
      <InlineMoney
        label="Send to review above"
        valueCents={5_000_00}
        onCommit={onCommit}
        minCents={0}
        maxCents={50_000_00}
      />,
    );
    const blank = screen.getByRole<HTMLInputElement>("spinbutton", { name: "Send to review above" });
    expect(blank.style.width).toBe("6ch");
    await userEvent.click(blank);
    await userEvent.keyboard("12000");
    expect(blank.style.width).toBe("5ch");
    await userEvent.tab();
    expect(onCommit.mock.calls).toEqual([[12_000_00]]);
  });

  it("InlineNumber steps with the arrow keys", async () => {
    const onCommit = vi.fn();
    render(<InlineNumber label="Look back" value={14} onCommit={onCommit} min={1} max={90} />);
    await userEvent.tab();
    await userEvent.keyboard("{ArrowUp}");
    expect(onCommit.mock.calls).toEqual([[15]]);
  });

  it("InlineSelect shows the choice in words and reports a change", async () => {
    const onValueChange = vi.fn();
    const options = [
      { value: "review", label: "send it to review", tone: "review" },
      { value: "deny", label: "deny it", tone: "deny" },
    ] as const;
    render(<InlineSelect label="When it triggers" options={options} value="review" onValueChange={onValueChange} />);
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "When it triggers" }), "deny it");
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("deny");
  });

  it("cannot be edited when the rule is off", async () => {
    const onCommit = vi.fn();
    render(<InlineNumber label="Look back" value={14} onCommit={onCommit} min={1} max={90} disabled />);
    await userEvent.click(input());
    await userEvent.keyboard("30{Enter}");
    expect(onCommit).not.toHaveBeenCalled();
  });
});
