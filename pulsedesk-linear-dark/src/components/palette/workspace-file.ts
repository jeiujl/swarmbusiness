"use client";

import { toast } from "@/components/ui";
import { usePulse } from "@/lib/store";

/** Local date, so a file saved in the evening is not named after tomorrow. */
function today(): string {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-");
}

export function exportWorkspace(): void {
  const file = new Blob([usePulse.getState().exportJson()], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = `pulsedesk-${today()}.json`;
  link.click();
  /* Safari starts the download on the next turn, so the address has to outlive this one. */
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  toast({ title: "Exported the workspace", description: link.download });
}

async function read(file: File): Promise<void> {
  const { verticalId, workspaces, prospect } = usePulse.getState();
  const json = await file.text().catch(() => "");
  const result = usePulse.getState().importJson(json);
  if (!result.ok) {
    toast({ title: "Could not import that file", description: result.error, tone: "missed" });
    return;
  }
  toast({
    title: "Imported the workspace",
    description: file.name,
    action: {
      label: "Undo",
      onClick: () => usePulse.setState({ verticalId, workspaces, prospect }),
    },
  });
}

/** Has to run inside the click or key press itself, or the browser blocks the file picker. */
export function importWorkspace(): void {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "application/json,.json";
  input.hidden = true;
  input.onchange = () => {
    const file = input.files?.[0];
    if (file) void read(file);
    input.remove();
  };
  input.oncancel = () => input.remove();
  /* Safari can lose the answer of a picker that is not part of the page. */
  document.body.append(input);
  input.click();
}
