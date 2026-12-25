import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { randomUUID } from "node:crypto";

/** docs/api.md taken apart, and a shell to run its commands in. */

export interface Block {
  /** The heading it stands under. */
  section: string;
  /** The line of the opening fence, counted from 1. */
  line: number;
  lang: string;
  code: string;
  /** What a comment right above it says about running it. */
  note: string | null;
  /** Nothing but blank lines stands between it and the block before: it shows what that one prints. */
  shown: boolean;
}

const FENCE = /^(\s*)```(\w*)\s*$/;
const NOTE = /^\s*<!--\s*(.*?)\s*-->\s*$/;

export function blocksOf(markdown: string): Block[] {
  const lines = markdown.split("\n");
  const blocks: Block[] = [];
  let section = "";
  let note: string | null = null;
  let shown = false;

  for (let i = 0; i < lines.length; i++) {
    const open = FENCE.exec(lines[i]);
    if (open) {
      const [, indent, lang] = open;
      const end = lines.indexOf(`${indent}\`\`\``, i + 1);
      if (end < 0) throw new Error(`Nothing closes the block on line ${i + 1}`);
      const code = lines.slice(i + 1, end).map((line) => (line.startsWith(indent) ? line.slice(indent.length) : line));
      blocks.push({ section, line: i + 1, lang, code: code.join("\n"), note, shown });
      i = end;
      note = null;
      shown = true;
      continue;
    }
    if (!lines[i].trim()) continue;
    note = NOTE.exec(lines[i])?.[1] ?? null;
    if (/^#+ /.test(lines[i])) section = lines[i].replace(/^#+ /, "");
    shown = false;
  }
  return blocks;
}

/** The guide with other text in one block. Its fences and indentation stay. */
export function withCode(markdown: string, { line }: Block, code: string): string {
  const lines = markdown.split("\n");
  const [, indent] = FENCE.exec(lines[line - 1])!;
  const end = lines.indexOf(`${indent}\`\`\``, line);
  const fresh = code.split("\n").map((text) => (text ? indent + text : text));
  return [...lines.slice(0, line), ...fresh, ...lines.slice(end)].join("\n");
}

/** Ids, keys and days are new every time. Everything else has to be the same. */
export const masked = (text: string): string =>
  text
    .replace(/\b(org|ord|doc|exc|dlv|req|key)_[a-z0-9]{8,}/g, "$1_*")
    .replace(/\bod_(test|live)_\w+/g, "od_$1_*")
    .replace(/\d{4}-\d\d-\d\d(T[\d:.]+Z)?/g, "<day>");

export interface Printed {
  status: number;
  out: string;
  err: string;
}

/** One bash for the whole guide, so that what one block defines is there in the next. */
export class Shell {
  readonly #child: ChildProcessWithoutNullStreams;
  #out = "";
  #err = "";
  #wake = () => {};

  constructor(folder: string) {
    // In a group of its own, so that what it leaves running in the background goes with it.
    this.#child = spawn("bash", ["--noprofile", "--norc"], { cwd: folder, detached: true });
    this.#child.stdout.on("data", (chunk) => ((this.#out += chunk), this.#wake()));
    this.#child.stderr.on("data", (chunk) => ((this.#err += chunk), this.#wake()));
    this.#child.on("exit", () => this.#wake());
  }

  async run(code: string): Promise<Printed> {
    this.#out = "";
    this.#err = "";
    const mark = randomUUID();
    this.#child.stdin.write(`${code}\nprintf '%s\\n' "${mark} $?"; printf '%s\\n' "${mark}" >&2\n`);
    const done = new RegExp(`${mark} (\\d+)\\n$`);
    while (!done.test(this.#out) || !this.#err.endsWith(`${mark}\n`)) {
      if (this.#child.exitCode !== null) throw new Error(`The shell has ended:\n${this.#err}`);
      await new Promise<void>((resolve) => (this.#wake = resolve));
    }
    return {
      status: Number(done.exec(this.#out)![1]),
      out: this.#out.replace(done, "").trimEnd(),
      err: this.#err.replace(`${mark}\n`, "").trimEnd(),
    };
  }

  close(): void {
    if (this.#child.pid !== undefined && this.#child.exitCode === null) process.kill(-this.#child.pid, "SIGTERM");
  }
}
