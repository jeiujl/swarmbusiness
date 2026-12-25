// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ChipInput, mergeEntries, splitEntries } from "@/components/ui/chip-input";
import { Field } from "@/components/ui/field";

function EmergencyWords({ start }: { start: string[] }) {
  const [words, setWords] = useState(start);
  return (
    <Field label="Emergency words">
      <ChipInput value={words} onChange={setWords} />
    </Field>
  );
}

const box = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Emergency words" });
const words = () => screen.queryAllByRole("listitem").map((item) => item.textContent);
const status = () => screen.getByRole("status").textContent;
const type = (text: string) => fireEvent.change(box(), { target: { value: text } });
const press = (key: string) => fireEvent.keyDown(box(), { key });

afterEach(cleanup);

describe("typing into a chip list", () => {
  beforeEach(() => {
    render(<EmergencyWords start={["burst", "no heat"]} />);
  });

  it("adds on Enter, tidies the spaces and says so", () => {
    type("  gas   smell ");
    press("Enter");
    expect(words()).toEqual(["burst", "no heat", "gas smell"]);
    expect(box().value).toBe("");
    expect(status()).toBe("Added gas smell.");
  });

  it("adds as soon as a comma is typed", () => {
    type("sewage,");
    expect(words()).toEqual(["burst", "no heat", "sewage"]);
  });

  it("ignores Enter in an empty box", () => {
    type("   ");
    press("Enter");
    expect(words()).toEqual(["burst", "no heat"]);
  });

  it("takes a pasted list in one go", () => {
    fireEvent.paste(box(), { clipboardData: { getData: () => "sewage, Burst\nflooding" } });
    expect(words()).toEqual(["burst", "no heat", "sewage", "flooding"]);
  });

  it("refuses a repeat whatever its case, and points at the one that is there", () => {
    type("BURST");
    press("Enter");
    expect(words()).toEqual(["burst", "no heat"]);
    expect(status()).toBe("burst is already on the list.");
  });

  it("keeps a word that was still in the box when the reader moved on", () => {
    type("sewage");
    fireEvent.blur(box());
    expect(words()).toEqual(["burst", "no heat", "sewage"]);
  });
});

describe("taking a chip out", () => {
  beforeEach(() => {
    render(<EmergencyWords start={["burst", "no heat", "sewage"]} />);
  });

  it("removes the last one with Backspace, but only from an empty box", () => {
    type("ga");
    press("Backspace");
    expect(words()).toHaveLength(3);
    type("");
    press("Backspace");
    expect(words()).toEqual(["burst", "no heat"]);
    expect(status()).toBe("Removed sewage.");
  });

  it("hands focus to the next chip, then back to the box when none are left", () => {
    fireEvent.click(screen.getByRole("button", { name: "Remove no heat" }));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Remove sewage" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove sewage" }));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Remove burst" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove burst" }));
    expect(document.activeElement).toBe(box());
    expect(words()).toEqual([]);
  });
});

describe("a list with a limit", () => {
  function ShortList({ start }: { start: string[] }) {
    const [words, setWords] = useState(start);
    return (
      <Field label="Emergency words">
        <ChipInput value={words} onChange={setWords} maxLength={12} maxEntries={3} />
      </Field>
    );
  }
  const paste = (text: string) =>
    fireEvent.paste(box(), { clipboardData: { getData: () => text } });

  it("stops typing at the longest entry, and turns away longer ones in a pasted list", () => {
    render(<ShortList start={["burst"]} />);
    expect(box().maxLength).toBe(12);
    paste("sewage, water through the ceiling");
    expect(words()).toEqual(["burst", "sewage"]);
    expect(status()).toBe("Too long. Keep each one to 12 characters.");
  });

  it("says when it is full and holds on to the word until there is room", () => {
    render(<ShortList start={["burst", "no heat"]} />);
    paste("sewage, flooding");
    expect(words()).toEqual(["burst", "no heat", "sewage"]);
    expect(status()).toBe("The list is full at 3. Take one out first.");
    expect(box().value).toBe("flooding");

    fireEvent.click(screen.getByRole("button", { name: "Remove burst" }));
    press("Enter");
    expect(words()).toEqual(["no heat", "sewage", "flooding"]);
    expect(status()).toBe("Added flooding.");
  });

  it("has no limit unless it is given one", () => {
    render(<EmergencyWords start={[]} />);
    expect(box().hasAttribute("maxlength")).toBe(false);
  });
});

describe("merging entries", () => {
  it("splits on commas and line breaks and drops the blanks", () => {
    expect(splitEntries("Leslieville, , East  York\n\nThe Junction,")).toEqual([
      "Leslieville",
      "East York",
      "The Junction",
    ]);
  });

  it("catches a repeat inside the same paste", () => {
    expect(mergeEntries(["leak"], ["Leak", "drip", "DRIP"])).toEqual({
      next: ["leak", "drip"],
      added: ["drip"],
      repeated: ["leak", "drip"],
    });
  });
});
