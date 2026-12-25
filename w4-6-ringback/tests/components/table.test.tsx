// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  nextSort,
  SortHeader,
  type SortState,
  Table,
  TableBody,
  TableHead,
  Td,
  Tr,
} from "@/components/ui/table";

afterEach(cleanup);

type Column = "at" | "caller" | "value";

function CallLog() {
  const [sort, setSort] = useState<SortState<Column>>({ column: "at", direction: "desc" });
  return (
    <Table caption="Calls in the last 30 days">
      <TableHead>
        <SortHeader column="at" sort={sort} onSort={setSort} first="desc">
          Time
        </SortHeader>
        <SortHeader column="caller" sort={sort} onSort={setSort}>
          Caller
        </SortHeader>
        <SortHeader column="value" sort={sort} onSort={setSort} first="desc" align="right">
          Value
        </SortHeader>
      </TableHead>
    </Table>
  );
}

const directions = () =>
  screen.getAllByRole("columnheader").map((header) => header.getAttribute("aria-sort"));
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

describe("SortHeader", () => {
  it("reports the direction on the sorted column and none on the rest", () => {
    render(<CallLog />);
    expect(directions()).toEqual(["descending", "none", "none"]);
  });

  it("starts a new column in its own natural direction, then turns it around", () => {
    render(<CallLog />);
    press("Caller");
    expect(directions()).toEqual(["none", "ascending", "none"]);
    press("Caller");
    expect(directions()).toEqual(["none", "descending", "none"]);
    press("Value");
    expect(directions()).toEqual(["none", "none", "descending"]);
  });

  it("works from no sort at all", () => {
    expect(nextSort<Column>(null, "value", "desc")).toEqual({
      column: "value",
      direction: "desc",
    });
  });
});

describe("a row that opens", () => {
  const show = () => {
    const open = vi.fn();
    render(
      <Table caption="Calls">
        <TableBody>
          <Tr selected onOpen={open}>
            <Td>
              <button type="button" onClick={open}>
                Priya
              </button>
            </Td>
            <Td>Burst pipe</Td>
          </Tr>
        </TableBody>
      </Table>,
    );
    return open;
  };

  it("opens from a press anywhere and leaves focus on its button", () => {
    const open = show();
    fireEvent.click(screen.getByText("Burst pipe"));
    expect(open).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Priya" }));
  });

  it("does not open twice when the button itself is pressed", () => {
    const open = show();
    fireEvent.click(screen.getByRole("button", { name: "Priya" }));
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("lets somebody select the text in it", () => {
    const open = show();
    window.getSelection()?.selectAllChildren(screen.getByText("Burst pipe"));
    fireEvent.click(screen.getByText("Burst pipe"));
    expect(open).not.toHaveBeenCalled();
    window.getSelection()?.removeAllRanges();
  });

  it("ignores presses inside a window opened from the row", () => {
    const open = vi.fn();
    render(
      <Table caption="Calls">
        <TableBody>
          <Tr onOpen={open}>
            <Td>
              <dialog open>Delete this call?</dialog>
            </Td>
          </Tr>
        </TableBody>
      </Table>,
    );
    fireEvent.click(screen.getByText("Delete this call?"));
    expect(open).not.toHaveBeenCalled();
  });

  it("says which row is open", () => {
    show();
    expect(screen.getByRole("row").getAttribute("aria-current")).toBe("true");
  });
});
