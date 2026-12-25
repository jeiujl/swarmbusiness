/**
 * Builds HTML files from strings, on the server and in the browser alike.
 * Everything put into a template is escaped unless it is markup itself, so a
 * contractor's text can never become part of a page.
 */

/** Markup that is safe to print as it is. */
export class Markup {
  constructor(readonly text: string) {}
  toString(): string {
    return this.text;
  }
}

type Part = string | number | Markup | null | undefined | false | Part[];

const ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, (ch) => ENTITIES[ch]);

function printed(part: Part): string {
  if (part == null || part === false) return "";
  if (Array.isArray(part)) return part.map(printed).join("");
  return part instanceof Markup ? part.text : escapeHtml(String(part));
}

/** html`<p>${text}</p>` with the text escaped. Lists are joined; null and false print nothing. */
export const html = (strings: TemplateStringsArray, ...parts: Part[]): Markup =>
  new Markup(strings.reduce((out, chunk, i) => out + printed(parts[i - 1]) + chunk));

/** One file with nothing to load, for opening from a mail or a folder. The styles go in as they are. */
export const htmlFile = ({ title, css, body }: { title: string; css: string; body: string }): string => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(title)}</title>
<style>${css}</style>
</head>
<body>
${body}
</body>
</html>
`;

/** No part number is longer than this. */
export const LONGEST_WORD = 24;

/** The pieces of a word that may stand on lines of their own: one, unless nobody would call it a word. */
export const piecesOf = (word: string): string[] => word.match(new RegExp(`.{1,${LONGEST_WORD}}`, "gsu")) ?? [];

function keptWhole(word: string): Part {
  const pieces = piecesOf(word);
  if (pieces.length > 1) return pieces.map((piece, i) => html`${i > 0 && html`<wbr>`}${piece}`);
  return word.includes("-") ? html`<span class="whole">${word}</span>` : word;
}

/** Keeps "THHN-12-BLK" on one line, and lets a run of letters nobody expects break, so it cannot push a table off the page. */
export const breakable = (text: string): Markup => html`${text.split(/(\s+)/).map(keptWhole)}`;

/** Text whose lines are already worked out. Each break has a class, so a narrow page can undo it. */
export function brokenLines(source: string, lines: string[]): Markup {
  let at = 0;
  const pieces = lines.map((line, i) => {
    const start = source.indexOf(line, at);
    const wasSpace = i > 0 && start > at;
    at = start + line.length;
    return `${i === 0 ? "" : wasSpace ? ' <br class="b">' : '<br class="b">'}${escapeHtml(line)}`;
  });
  return new Markup(pieces.join(""));
}

/** Keeps some words, such as a phone number, on one line wherever they stand. */
export const unbroken = (markup: Markup, words: string): Markup =>
  words ? new Markup(markup.text.replaceAll(escapeHtml(words), `<span class="whole">${escapeHtml(words)}</span>`)) : markup;

/** An address people can click, when it is one. It can be shown with its line breaks. */
export const mailLink = (email: string, subject: string, shown = html`${email}`): Markup =>
  /^[\w.+-]+@[\w.-]+$/.test(email)
    ? html`<a href="mailto:${email}?subject=${encodeURIComponent(subject)}">${shown}</a>`
    : shown;
