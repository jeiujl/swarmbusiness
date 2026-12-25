import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { parse } from "yaml";
import type { SkillId } from "@/lib/engine/types";
import { SKILLS, skillMeta, type SkillMeta } from "./catalog";

/**
 * Reads the real skill files, for the Skills Library. The pages are static, so
 * this runs while the site is being built and never in a browser.
 */

interface SkillSection {
  /** For links: "common-mistakes". */
  id: string;
  title: string;
  /** Markdown under the heading, up to the next one. */
  text: string;
}

export interface SkillFile {
  /** From the frontmatter. The command is this with a slash in front. */
  name: string;
  /** From the frontmatter. Claude reads it to decide when to pick the skill up. */
  description: string;
  /** What Claude Code refuses to use while the skill runs. */
  disallowedTools: string[];
  /** The lines between the two `---`, exactly as written. */
  frontmatter: string;
  /** Everything after them. */
  body: string;
  /** The `##` parts of the body, in order. */
  sections: SkillSection[];
  /** Size of the file in bytes. */
  size: number;
  /** The whole file, exactly as it is on disk. */
  raw: string;
  /** Other files in the skill's folder that it sends Claude to read. */
  extras: { path: string; raw: string }[];
}

export interface LibrarySkill extends SkillMeta {
  /** Null when there is no readable SKILL.md in its folder. */
  file: SkillFile | null;
}

const ROOT = path.join(/* turbopackIgnore: true */ process.cwd(), ".claude", "skills");

/** All thirteen, in run order, whether or not their files are there. */
export function loadSkills(): Promise<LibrarySkill[]> {
  return Promise.all(SKILLS.map((meta) => loadSkill(meta.id)));
}

export async function loadSkill(id: SkillId): Promise<LibrarySkill> {
  const folder = path.join(ROOT, id);
  try {
    const raw = await readFile(path.join(folder, "SKILL.md"), "utf8");
    return { ...skillMeta(id), file: { ...parseSkill(raw, id), extras: await readExtras(folder) } };
  } catch {
    return { ...skillMeta(id), file: null };
  }
}

/** Every other text file in the folder, however deep. */
async function readExtras(folder: string): Promise<SkillFile["extras"]> {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile() && /\.(?:md|txt|json)$/.test(entry.name))
    .map((entry) => path.relative(folder, path.join(entry.parentPath, entry.name)).split(path.sep).join("/"))
    .filter((file) => file !== "SKILL.md")
    .sort();
  return Promise.all(files.map(async (file) => ({ path: file, raw: await readFile(path.join(folder, file), "utf8") })));
}

/** Splits a SKILL.md into its parts. `fallbackName` is used when the frontmatter can't be read. */
export function parseSkill(raw: string, fallbackName: string): Omit<SkillFile, "extras"> {
  const match = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(raw);
  const frontmatter = match?.[1] ?? "";
  const body = raw.slice(match?.[0].length ?? 0).trim();
  const fields = readFields(frontmatter);
  return {
    name: asText(fields.name) || fallbackName,
    description: asText(fields.description),
    disallowedTools: asList(fields["disallowed-tools"]),
    frontmatter,
    body,
    sections: splitSections(body),
    size: Buffer.byteLength(raw, "utf8"),
    raw,
  };
}

function readFields(frontmatter: string): Record<string, unknown> {
  try {
    const fields: unknown = parse(frontmatter);
    return typeof fields === "object" && fields !== null ? (fields as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function asText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Tools may be written as a YAML list or on one line, with commas or spaces. */
function asList(value: unknown): string[] {
  const items = Array.isArray(value) ? value.map(String) : asText(value).split(/,|\s+/);
  return items.map((item) => item.trim()).filter(Boolean);
}

/** The id a heading gets, so a link to it and the heading itself always agree. */
export function sectionId(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");
}

/** Finds the `##` headings, leaving out the ones inside code blocks. */
function splitSections(body: string): SkillSection[] {
  const sections: { title: string; lines: string[] }[] = [];
  let fence: string | null = null;
  for (const line of body.split(/\r?\n/)) {
    const mark = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    if (mark && !fence) fence = mark;
    else if (mark && fence && mark[0] === fence[0] && mark.length >= fence.length && line.trim() === mark) fence = null;

    const title = fence ? undefined : /^##\s+(.+?)\s*#*$/.exec(line)?.[1];
    if (title) sections.push({ title, lines: [] });
    else sections.at(-1)?.lines.push(line);
  }
  return sections.map(({ title, lines }) => ({ id: sectionId(title), title, text: lines.join("\n").trim() }));
}
