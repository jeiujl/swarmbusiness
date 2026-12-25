import type { StudioOutputs } from "@/lib/engine/types";
import type { CreatorWorkspace } from "@/lib/workspace/types";

// STUB: replaced by the Audit & Drafts Engine.

/** The whole studio as one Markdown file, with the creator's edits, facts and decisions applied. */
export function contentPackMarkdown(workspace: CreatorWorkspace, _outputs: StudioOutputs): string {
  return `# Content Pack: ${workspace.creator.name}\n`;
}

export function contentPackFilename(workspace: CreatorWorkspace): string {
  return `content-pack-${workspace.id}.md`;
}
