"use client";

import { Button, type ButtonLook, type ButtonSize } from "@/components/ui/button";
import { toast } from "@/components/ui/live";
import { downloadFile } from "@/lib/download";
import { rulesEngine } from "@/lib/engine";
import { contentPackFilename, contentPackMarkdown } from "@/lib/export/content-pack";
import { runAll } from "@/lib/studio/pipeline";
import { useWorkspace } from "@/lib/workspace/store";

/** Every draft for the open creator in one Markdown file, saved to this device. */
export function ExportButton({
  look = "primary",
  size = "sm",
  className,
}: {
  look?: ButtonLook;
  size?: ButtonSize;
  className?: string;
}) {
  const workspace = useWorkspace();

  function exportPack() {
    try {
      const pack = contentPackMarkdown(workspace, runAll(workspace, rulesEngine));
      downloadFile(contentPackFilename(workspace), pack);
      toast("Content Pack saved to your downloads. Everything in it is a draft.");
    } catch {
      toast("The Content Pack couldn't be put together. Open each page and copy the drafts from there.");
    }
  }

  return (
    <Button look={look} size={size} className={className} onClick={exportPack}>
      Export Content Pack
    </Button>
  );
}
