// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Field } from "@/components/ui/field";
import { SearchInput, TextArea, TextInput } from "@/components/ui/text-input";
import "./support";

describe("Field", () => {
  it("connects its label and its hint to the control", () => {
    render(
      <Field label="Item" hint="As it would read on the invoice." required>
        <TextInput />
      </Field>,
    );
    const control = screen.getByRole("textbox", { name: "Item" });
    expect(control).toHaveAccessibleDescription("As it would read on the invoice.");
    expect(control).toBeRequired();
    expect(control).not.toHaveAttribute("aria-invalid");
  });

  it("marks the control as invalid and reads the error before the hint", () => {
    render(
      <Field label="Vendor" hint="A name or a domain." error="Choose a vendor, or add a new one first.">
        <TextInput />
      </Field>,
    );
    const control = screen.getByRole("textbox", { name: "Vendor" });
    expect(control).toHaveAttribute("aria-invalid", "true");
    expect(control).toHaveAccessibleDescription("Choose a vendor, or add a new one first. A name or a domain.");
  });

  it("leaves the control's own handlers and description alone", async () => {
    const onChange = vi.fn();
    render(
      <>
        <p id="own">Shown to the agent.</p>
        <Field label="Note" hint="Goes into the audit log.">
          <TextArea aria-describedby="own" onChange={onChange} />
        </Field>
      </>,
    );
    const control = screen.getByRole("textbox", { name: "Note" });
    await userEvent.type(control, "ok");
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(control).toHaveAccessibleDescription("Shown to the agent.");
  });

  it("can hide its label without losing it", () => {
    render(
      <Field label="Reason" hideLabel>
        <TextInput />
      </Field>,
    );
    expect(screen.getByRole("textbox", { name: "Reason" })).toBeInTheDocument();
  });
});

describe("SearchInput", () => {
  function Search() {
    const [value, setValue] = useState("");
    return <SearchInput label="Search vendors" value={value} onValueChange={setValue} />;
  }

  it("is named by its label, which is also the placeholder", () => {
    render(<Search />);
    expect(screen.getByRole("searchbox", { name: "Search vendors" })).toHaveAttribute("placeholder", "Search vendors");
  });

  it("clears with Escape and with its button, and keeps the focus", async () => {
    render(<Search />);
    const search = screen.getByRole("searchbox");
    expect(screen.queryByRole("button", { name: "Clear search" })).not.toBeInTheDocument();
    await userEvent.type(search, "token{Escape}");
    expect(search).toHaveValue("");
    await userEvent.type(search, "token");
    await userEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(search).toHaveValue("");
    expect(search).toHaveFocus();
  });
});
