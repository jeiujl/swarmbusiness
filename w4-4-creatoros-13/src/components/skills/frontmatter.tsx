import { MarkedCopy, type CopyMark } from "@/components/ui/marked-copy";
import type { SkillFile } from "@/lib/skills/loader";

/** What each blocked tool would let a skill do. Tools that do the same thing share a phrase. */
const TOOL_MEANS: Record<string, string> = {
  Bash: "run commands",
  PowerShell: "run commands",
  WebFetch: "open web pages",
  WebSearch: "open web pages",
  Agent: "start helper agents",
  "mcp__*": "use connected apps",
};

function either(items: readonly string[]): string {
  return items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} or ${items.at(-1)}`;
}

function lockNote(tools: readonly string[]): string {
  const means = [...new Set(tools.map((tool) => TOOL_MEANS[tool] ?? `use ${tool}`))];
  return `The lock. While this skill runs, Claude Code refuses to ${either(means)}. It can still save your draft.`;
}

/** The lines at the top of a skill file, with a note in the margin about what each one does. */
export function Frontmatter({ file }: { file: SkillFile }) {
  const notes: Record<string, string> = {
    name: `The command. Type /${file.name} at the start of your message.`,
    description: "How Claude knows when to use it without being asked. It listens for requests like these.",
    "disallowed-tools": lockNote(file.disallowedTools),
  };
  const marks: CopyMark[] = Array.from(file.frontmatter.matchAll(/^([\w-]+):/gm), (match) => ({
    start: match.index,
    end: match.index + match[1]!.length,
    note: notes[match[1]!],
  })).filter((mark) => mark.note);
  return <MarkedCopy label="The top of the file" size="base" text={file.frontmatter} marks={marks} />;
}
