// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { ReasonDialog, type ReasonDialogProps } from "@/components/ui/reason-dialog";
import "./support";

const NEEDED = "Add a note saying why Tokenquay changes status.";

function Block({ onConfirm }: Pick<ReasonDialogProps, "onConfirm">) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Block vendor
      </button>
      <ReasonDialog
        open={open}
        onClose={() => setOpen(false)}
        title="Block Tokenquay"
        confirmLabel="Block Tokenquay"
        onConfirm={onConfirm}
        suggestions={["Not a vendor we know.", "No reseller agreement."]}
      >
        <p>The rules will deny every purchase from this vendor.</p>
      </ReasonDialog>
    </>
  );
}

const confirming = () => vi.fn((reason: string) => (reason.trim() ? { ok: true as const } : { ok: false as const, message: NEEDED }));
const open = async (onConfirm: ReasonDialogProps["onConfirm"]) => {
  render(<Block onConfirm={onConfirm} />);
  await userEvent.click(screen.getByRole("button", { name: "Block vendor" }));
  return screen.getByRole("textbox", { name: "Reason" });
};

describe("ReasonDialog", () => {
  it("starts in the field, takes a reason and closes", async () => {
    const onConfirm = confirming();
    const field = await open(onConfirm);
    expect(field).toHaveFocus();
    await userEvent.keyboard("Nobody has checked them.");
    await userEvent.click(screen.getByRole("button", { name: "Block Tokenquay" }));
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith("Nobody has checked them.");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("stays open without a reason, says what is missing, and forgets it once there is one", async () => {
    const field = await open(confirming());
    await userEvent.click(screen.getByRole("button", { name: "Block Tokenquay" }));
    expect(field).toHaveFocus();
    expect(field).toHaveAccessibleDescription(expect.stringContaining(NEEDED));
    await userEvent.keyboard("N");
    expect(screen.queryByText(NEEDED)).not.toBeInTheDocument();
  });

  it("takes a ready-made reason, which can still be edited, and Ctrl+Enter", async () => {
    const onConfirm = confirming();
    await open(onConfirm);
    await userEvent.click(screen.getByRole("button", { name: "No reseller agreement." }));
    await userEvent.keyboard(" Asked on Monday.{Control>}{Enter}{/Control}");
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith("No reseller agreement. Asked on Monday.");
  });

  it("starts empty again after it was cancelled", async () => {
    await open(confirming());
    await userEvent.keyboard("Half a thought");
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await userEvent.click(screen.getByRole("button", { name: "Block vendor" }));
    expect(screen.getByRole("textbox", { name: "Reason" })).toHaveValue("");
  });
});
