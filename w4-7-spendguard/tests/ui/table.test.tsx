// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Fold, RowTarget, type Sort, SortTh, Table, TableBody, TableHead, Td, Th, Tr } from "@/components/ui/table";
import "./support";

const ROWS = [
  { id: "a", agent: "Procurement Agent", spent: "$22,140.00" },
  { id: "b", agent: "Marketing Ops Agent", spent: "$18,960.00" },
  { id: "c", agent: "Travel Desk Agent", spent: "$940.00" },
];

function Agents({ onActivate, onFreeze = () => undefined }: { onActivate: (id: string) => void; onFreeze?: () => void }) {
  const [sort, setSort] = useState<Sort<"agent" | "spent">>({ key: "spent", direction: "desc" });
  return (
    <Table label="Agents">
      <TableHead>
        <SortTh sortKey="agent" sort={sort} onSort={setSort}>
          Agent
        </SortTh>
        <SortTh sortKey="spent" sort={sort} onSort={setSort} firstDirection="desc" align="end">
          Committed
        </SortTh>
        <Th>
          <span className="sr-only">Actions</span>
        </Th>
      </TableHead>
      <TableBody>
        {ROWS.map((row) => (
          <Tr key={row.id} selected={row.id === "b"} onActivate={() => onActivate(row.id)} data-agent-id={row.id}>
            <Td>
              <RowTarget>{row.agent}</RowTarget>
            </Td>
            <Td align="end" figure>
              {row.spent}
            </Td>
            <Td>
              <button type="button" onClick={onFreeze}>
                Freeze
              </button>
            </Td>
          </Tr>
        ))}
      </TableBody>
    </Table>
  );
}

const target = (name: string) => screen.getByRole("button", { name });

describe("a clickable row", () => {
  it("opens on a click anywhere in it, and with the keyboard through its target", async () => {
    const onActivate = vi.fn();
    render(<Agents onActivate={onActivate} />);
    await userEvent.click(screen.getByText("$22,140.00"));
    target("Travel Desk Agent").focus();
    await userEvent.keyboard("{Enter}");
    expect(onActivate.mock.calls).toEqual([["a"], ["c"]]);
  });

  it("opens once on a click on its target", async () => {
    const onActivate = vi.fn();
    render(<Agents onActivate={onActivate} />);
    await userEvent.click(target("Procurement Agent"));
    expect(onActivate).toHaveBeenCalledExactlyOnceWith("a");
  });

  it("can carry a link for a new tab, and still opens in place on a plain click", async () => {
    const onActivate = vi.fn();
    render(
      <Table label="Requests">
        <TableBody>
          <Tr onActivate={onActivate}>
            <Td>
              <RowTarget href="?request=REQ-1306">LLM API credits</RowTarget>
            </Td>
          </Tr>
        </TableBody>
      </Table>,
    );
    const link = screen.getByRole("link", { name: "LLM API credits" });
    expect(link).toHaveAttribute("href", "?request=REQ-1306");
    await userEvent.click(link);
    expect(onActivate).toHaveBeenCalledOnce();
  });

  it("leaves other buttons in the row to themselves", async () => {
    const onActivate = vi.fn();
    const onFreeze = vi.fn();
    render(<Agents onActivate={onActivate} onFreeze={onFreeze} />);
    await userEvent.click(within(screen.getByRole("row", { name: /Travel Desk/ })).getByRole("button", { name: "Freeze" }));
    expect(onFreeze).toHaveBeenCalledOnce();
    expect(onActivate).not.toHaveBeenCalled();
  });

  it("does not open when text in it is being selected", async () => {
    const onActivate = vi.fn();
    render(<Agents onActivate={onActivate} />);
    const figure = screen.getByText("$940.00");
    await userEvent.pointer([{ keys: "[MouseLeft>]", target: figure, offset: 0 }, { offset: 4 }, { keys: "[/MouseLeft]" }]);
    expect(window.getSelection()?.toString()).toBe("$940");
    expect(onActivate).not.toHaveBeenCalled();
  });

  it("is reached with the arrow keys, Home and End from the row before", async () => {
    render(<Agents onActivate={vi.fn()} />);
    target("Procurement Agent").focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(target("Marketing Ops Agent")).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(target("Travel Desk Agent")).toHaveFocus();
    // The list does not wrap: at its end the focus stays where it is.
    await userEvent.keyboard("{ArrowDown}");
    expect(target("Travel Desk Agent")).toHaveFocus();
    await userEvent.keyboard("{Home}");
    expect(target("Procurement Agent")).toHaveFocus();
  });

  it("says which row is selected", () => {
    render(<Agents onActivate={vi.fn()} />);
    expect(target("Marketing Ops Agent")).toHaveAttribute("aria-current", "true");
    expect(target("Procurement Agent")).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("row", { name: /Marketing/ })).toHaveAttribute("data-agent-id", "b");
  });
});

describe("SortTh", () => {
  const heading = (name: string) => screen.getByRole("columnheader", { name });

  it("starts in the direction that suits the column, and turns around on a second click", async () => {
    render(<Agents onActivate={vi.fn()} />);
    expect(heading("Committed")).toHaveAttribute("aria-sort", "descending");
    expect(heading("Agent")).not.toHaveAttribute("aria-sort");
    await userEvent.click(screen.getByRole("button", { name: "Agent" }));
    expect(heading("Agent")).toHaveAttribute("aria-sort", "ascending");
    expect(heading("Committed")).not.toHaveAttribute("aria-sort");
    await userEvent.click(screen.getByRole("button", { name: "Agent" }));
    expect(heading("Agent")).toHaveAttribute("aria-sort", "descending");
    await userEvent.click(screen.getByRole("button", { name: "Committed" }));
    expect(heading("Committed")).toHaveAttribute("aria-sort", "descending");
  });
});

it("a dropped column and what replaces it carry the same width, so exactly one of them shows", () => {
  render(
    <Table label="Requests">
      <TableHead>
        <Th>Item</Th>
        <Th hideBelow="wide">Vendor</Th>
      </TableHead>
      <TableBody>
        <Tr>
          <Td>
            LLM API credits
            <Fold below="wide">Tokenquay</Fold>
          </Td>
          <Td hideBelow="wide">Tokenquay</Td>
        </Tr>
      </TableBody>
    </Table>,
  );
  const [inFold, inColumn] = screen.getAllByText("Tokenquay");
  expect(inFold).toHaveAttribute("data-below", "wide");
  expect(inColumn).toHaveAttribute("data-hide-below", "wide");
  expect(screen.getByRole("columnheader", { name: "Vendor" })).toHaveAttribute("data-hide-below", "wide");
});
