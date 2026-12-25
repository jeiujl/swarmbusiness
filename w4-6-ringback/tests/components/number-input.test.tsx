// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Field } from "@/components/ui/field";
import { NumberInput } from "@/components/ui/inputs";

const reported = vi.fn();

function JobValue() {
  const [price, setPrice] = useState(650);
  return (
    <Field label="Burst pipe" hint="Demo estimate">
      <NumberInput
        prefix="$"
        max={5000}
        value={price}
        onChange={(value) => {
          reported(value);
          setPrice(value);
        }}
      />
    </Field>
  );
}

beforeEach(() => {
  reported.mockClear();
  render(<JobValue />);
});
afterEach(cleanup);

const box = () => screen.getByRole<HTMLInputElement>("spinbutton", { name: "Burst pipe" });
const type = (value: string) => fireEvent.change(box(), { target: { value } });

describe("NumberInput", () => {
  it("reports whole numbers as they are typed and drops everything else", () => {
    type("$7x20");
    expect(reported).toHaveBeenLastCalledWith(720);
    expect(box().value).toBe("720");
  });

  it("keeps an empty or out-of-range figure to itself, then puts the last good one back", () => {
    type("");
    expect(box().value).toBe("");
    expect(box().getAttribute("aria-invalid")).toBe("true");
    type("9000");
    expect(reported).not.toHaveBeenCalled();
    fireEvent.blur(box());
    expect(box().value).toBe("650");
    expect(box().getAttribute("aria-invalid")).toBeNull();
  });

  it("steps with the arrow keys and stops at the limits", () => {
    fireEvent.keyDown(box(), { key: "ArrowUp" });
    expect(box().value).toBe("651");
    fireEvent.keyDown(box(), { key: "ArrowDown", shiftKey: true });
    expect(box().value).toBe("641");
    type("4995");
    fireEvent.keyDown(box(), { key: "ArrowUp", shiftKey: true });
    expect(box().value).toBe("5000");
  });

  it("takes its description from the field around it", () => {
    const note = document.getElementById(box().getAttribute("aria-describedby")!);
    expect(note?.textContent).toBe("Demo estimate");
  });
});
