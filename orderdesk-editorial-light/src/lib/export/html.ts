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

/** An address people can click, when it is one. */
export const mailLink = (email: string, subject: string): Markup =>
  /^[\w.+-]+@[\w.-]+$/.test(email)
    ? html`<a href="mailto:${email}?subject=${encodeURIComponent(subject)}">${email}</a>`
    : html`${email}`;
