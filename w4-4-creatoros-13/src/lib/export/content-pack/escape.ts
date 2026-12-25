import type { VoiceProfile } from "@/lib/engine/types";

/**
 * Everything in the pack started as something somebody pasted: a comment, a
 * message, a script. It's treated as words and never as Markdown, so nothing
 * inside it can add a heading, break a table, load an image or make a link.
 */

/** Control characters, and the ones that make text read backwards. New lines and tabs stay. */
function isHidden(char: string): boolean {
  const code = char.codePointAt(0)!;
  const isControl = (code < 32 && code !== 9 && code !== 10) || (code >= 127 && code < 160);
  return isControl || code === 0x200e || code === 0x200f || (code >= 0x202a && code <= 0x202e) || (code >= 0x2066 && code <= 0x2069);
}

export function clean(text: string): string {
  return Array.from(text.replace(/\r\n?|[\u2028\u2029]/g, "\n"))
    .filter((char) => !isHidden(char))
    .join("");
}

/** Anything a Markdown reader would turn into something to click. */
const CLICKABLE = /((?:(?:https?|ftp):\/\/|www\.|(?:javascript|vbscript|data|file|mailto|tel):)[^\s`|<>()[\]\\"']*|[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+)/giu;

function escapePlain(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/&(?=#?\w+;)/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/[`*~]/g, "\\$&")
    // "[link](somewhere)" and "[link]: somewhere". A gap like [tool name] is left as it is.
    .replace(/\](?=\s*[([:])/g, "\\]")
    // Underscores inside a handle are harmless. At the edge of a word they start italics.
    .replace(/_/g, (mark, at: number, whole: string) => (/[\p{L}\p{N}]/u.test(whole[at - 1] ?? "") && /[\p{L}\p{N}]/u.test(whole[at + 1] ?? "") ? mark : `\\${mark}`));
}

/** "# Heading", "- item", "1. item" and "[x] done" only mean something at the start of a line. */
function escapeStart(line: string): string {
  return line
    .replace(/^(?=#{1,6}(?:\s|$))/, "\\")
    .replace(/^(?=[-+=](?:\s|$|[-=]))/, "\\")
    .replace(/^(\d{1,9})(?=[.)](?:\s|$))/, "$1\\")
    .replace(/^(?=\[[ xX]\])/, "\\");
}

/** One line of somebody's words, safe in a sentence, a list or a table. Links are shown as code, so they can be read and not opened. */
export function inline(text: string): string {
  const line = clean(text).replace(/\s+/g, " ").trim();
  const parts = line.split(CLICKABLE).map((part, at) => (at % 2 === 1 ? `\`${part}\`` : escapePlain(part)));
  return escapeStart(parts.join(""));
}

/** Somebody's words, set apart as a quotation. */
export function quote(text: string): string {
  const lines = clean(text).trim().split("\n").map((line) => inline(line));
  return lines
    .filter((line, at) => line !== "" || lines[at - 1] !== "")
    .map((line) => (line ? `> ${line}` : ">"))
    .join("\n>\n")
    .replace(/(?:\n>)+(?=\n>\n>)/g, "");
}

/** Copy to paste somewhere else, exactly as it is. The fence is always longer than any inside it. */
export function copyable(text: string): string {
  const longest = Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length));
  const fence = "`".repeat(Math.max(3, longest + 1));
  return `${fence}text\n${clean(text).trim()}\n${fence}`;
}

/** A table, or one plain line when there's nothing to put in it. Cells are already safe, apart from the bars that would split them. */
export function table(columns: readonly string[], rows: readonly (readonly string[])[], empty: string): string {
  if (rows.length === 0) return empty;
  const line = (cells: readonly string[]) => `| ${cells.map((cell) => cell.replace(/\|/g, "\\|") || " ").join(" | ")} |`;
  return [line(columns), `|${columns.map(() => " --- ").join("|")}|`, ...rows.map(line)].join("\n");
}

export const bullets = (items: readonly string[]) => items.map((item) => `- ${item}`).join("\n");

/** The profile's own export writes tables itself, so only its words need cleaning. */
export function safeProfile(profile: VoiceProfile): VoiceProfile {
  const { creator, confidence, tone, rhythm, vocabulary, phrases, habits, humor, pov, avoid, niche, facts } = profile;
  return {
    ...profile,
    creator: { name: inline(creator.name), handle: inline(creator.handle) },
    confidence: { ...confidence, reason: inline(confidence.reason) },
    tone: tone.map((axis) => ({ ...axis, evidence: inline(axis.evidence) })),
    rhythm: { ...rhythm, pattern: inline(rhythm.pattern) },
    vocabulary: vocabulary.map((term) => ({ ...term, word: inline(term.word) })),
    phrases: phrases.map((phrase) => ({ ...phrase, text: inline(phrase.text) })),
    habits: habits.map((habit) => ({ ...habit, example: inline(habit.example) })),
    humor: { ...humor, style: inline(humor.style), examples: humor.examples.map((text) => inline(text)) },
    pov: { ...pov, summary: inline(pov.summary) },
    avoid: avoid.map((item) => ({ ...item, term: inline(item.term), reason: inline(item.reason) })),
    niche: { label: inline(niche.label), keywords: niche.keywords.map((text) => inline(text)), audience: niche.audience && inline(niche.audience), audienceEvidence: niche.audienceEvidence && inline(niche.audienceEvidence) },
    facts: facts.map((fact) => ({ ...fact, text: inline(fact.text), quote: inline(fact.quote) })),
  };
}
