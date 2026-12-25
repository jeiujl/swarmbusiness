// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Drawer } from "@/components/ui/drawer";
import { Field } from "@/components/ui/field";
import { Menu, MenuItem } from "@/components/ui/menu";
import { MoneyInput } from "@/components/ui/number-input";
import { TextInput } from "@/components/ui/text-input";
import { Tooltip } from "@/components/ui/tooltip";
import "./support";

/** A request's drawer that holds everything that has an Escape of its own, and a confirmation. */
function RequestDrawer({ onDeny = () => undefined }: { onDeny?: () => void }) {
  const [open, setOpen] = useState(false);
  const [denying, setDenying] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open request</Button>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title="LLM API credits, annual prepay"
        meta="REQ-1204"
        footer={<Button onClick={() => setDenying(true)}>Deny purchase</Button>}
      >
        <Menu label="More" trigger={<Button>More</Button>}>
          <MenuItem onSelect={() => undefined}>Copy id</MenuItem>
        </Menu>
        <Field label="Amount">
          <MoneyInput valueCents={4_800_00} onCommit={() => undefined} />
        </Field>
        <Tooltip content="Checked against the last 14 days">
          <button type="button">Duplicate window</button>
        </Tooltip>
        <ConfirmDialog
          open={denying}
          onCancel={() => setDenying(false)}
          title="Deny this purchase?"
          confirmLabel="Deny purchase"
          variant="deny"
          onConfirm={() => {
            setDenying(false);
            onDeny();
          }}
        >
          The agent is told why, and nothing is paid.
        </ConfirmDialog>
      </Drawer>
    </>
  );
}

const drawer = () => screen.getByRole("dialog", { name: /LLM API credits/ });
const openDrawer = async () => {
  await userEvent.click(screen.getByRole("button", { name: "Open request" }));
  return drawer();
};

describe("Drawer", () => {
  it("takes its name and the focus from its title, and gives the focus back when it closes", async () => {
    render(<RequestDrawer />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await openDrawer();
    expect(within(drawer()).getByRole("heading", { name: /LLM API credits/ })).toHaveFocus();
    await userEvent.click(within(drawer()).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open request" })).toHaveFocus();
  });

  it("closes on Escape", async () => {
    render(<RequestDrawer />);
    await openDrawer();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("keeps its content while it slides out, then drops it", async () => {
    render(<RequestDrawer />);
    await openDrawer();
    await userEvent.keyboard("{Escape}");
    expect(screen.getByText("REQ-1204")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("REQ-1204")).not.toBeInTheDocument());
  });

  it("shows the demo badge, because on a phone it covers the one in the top bar", async () => {
    render(<RequestDrawer />);
    expect(within(await openDrawer()).getByText("Simulated demo data — no real payments.")).toBeInTheDocument();
  });

  it("closes on a click outside, but not when a selection is dragged out of it", async () => {
    render(<RequestDrawer />);
    const element = await openDrawer();
    element.getBoundingClientRect = () => new DOMRect(840, 0, 600, 900);
    fireEvent.mouseDown(element, { clientX: 900, clientY: 300 });
    fireEvent.click(element, { clientX: 300, clientY: 300 });
    expect(drawer()).toBeInTheDocument();
    fireEvent.mouseDown(element, { clientX: 300, clientY: 300 });
    fireEvent.click(element, { clientX: 300, clientY: 300 });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("Escape inside a drawer closes one thing at a time", () => {
  it("first the menu", async () => {
    render(<RequestDrawer />);
    await openDrawer();
    await userEvent.click(screen.getByRole("button", { name: "More" }));
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(drawer()).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("first the amount being typed", async () => {
    render(<RequestDrawer />);
    await openDrawer();
    await userEvent.click(screen.getByRole("spinbutton", { name: "Amount" }));
    await userEvent.keyboard("99{Escape}");
    expect(screen.getByRole("spinbutton", { name: "Amount" })).toHaveValue("$4,800");
    expect(drawer()).toBeInTheDocument();
  });

  it("first the tooltip", async () => {
    render(<RequestDrawer />);
    await openDrawer();
    await userEvent.hover(screen.getByRole("button", { name: "Duplicate window" }));
    await screen.findByRole("tooltip");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    expect(drawer()).toBeInTheDocument();
  });

  it("first the confirmation on top of it", async () => {
    render(<RequestDrawer />);
    await openDrawer();
    await userEvent.click(screen.getByRole("button", { name: "Deny purchase" }));
    expect(screen.getByRole("dialog", { name: "Deny this purchase?" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Deny this purchase?" })).not.toBeInTheDocument();
    expect(drawer()).toBeInTheDocument();
  });
});

describe("ConfirmDialog", () => {
  it("does nothing on cancel, and leaves the drawer under it open", async () => {
    const onDeny = vi.fn();
    render(<RequestDrawer onDeny={onDeny} />);
    await openDrawer();
    await userEvent.click(screen.getByRole("button", { name: "Deny purchase" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onDeny).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog", { name: "Deny this purchase?" })).not.toBeInTheDocument();
    expect(drawer()).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Deny purchase" })).toHaveFocus();
  });

  it("confirms with the same words as the button that opened it", async () => {
    const onDeny = vi.fn();
    render(<RequestDrawer onDeny={onDeny} />);
    await openDrawer();
    await userEvent.click(screen.getByRole("button", { name: "Deny purchase" }));
    const question = screen.getByRole("dialog", { name: "Deny this purchase?" });
    await userEvent.click(within(question).getByRole("button", { name: "Deny purchase" }));
    expect(onDeny).toHaveBeenCalledOnce();
  });
});

it("a dialog can start on a field instead of on its title", () => {
  render(
    <Dialog open onClose={() => undefined} title="Add a vendor" actions={<Button variant="primary">Add vendor</Button>}>
      <Field label="Name">
        <TextInput data-autofocus="" />
      </Field>
    </Dialog>,
  );
  expect(screen.getByRole("textbox", { name: "Name" })).toHaveFocus();
});
