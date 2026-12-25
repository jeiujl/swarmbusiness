import Link from "next/link";
import { isValidElement, type ReactNode } from "react";
import ReactMarkdown, { type Components, type ExtraProps } from "react-markdown";
import remarkGfm from "remark-gfm";
import { SKILLS } from "@/lib/skills/catalog";
import { sectionId } from "@/lib/skills/loader";

type HtmlElement = NonNullable<ExtraProps["node"]>;

/**
 * A skill file, set for reading. Its headings go one level down, because the
 * page already has a title, and every skill it names links to that skill.
 */
export function Markdown({ text }: { text: string }) {
  return (
    <div className="max-w-[42rem] [overflow-wrap:anywhere] [&>:first-child]:mt-0">
      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[labelCells]} components={COMPONENTS}>
        {text}
      </ReactMarkdown>
    </div>
  );
}

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  return isValidElement<{ children?: ReactNode }>(node) ? textOf(node.props.children) : "";
}

function elementsIn(parent: { children: readonly { type: string }[] }): HtmlElement[] {
  return parent.children.filter((child): child is HtmlElement => child.type === "element");
}

function wordsIn(node: { type: string }): string {
  if ("value" in node) return String(node.value);
  return "children" in node ? (node.children as { type: string }[]).map(wordsIn).join("") : "";
}

/** Writes each column's heading on its cells. On a phone the rows stack, and the cells still say what they are. */
function labelCells() {
  return function label(tree: { children: readonly { type: string }[] }) {
    for (const element of elementsIn(tree)) {
      if (element.tagName !== "table") {
        label(element);
        continue;
      }
      const [head, body] = elementsIn(element);
      const headings = head ? elementsIn(head).flatMap(elementsIn).map(wordsIn) : [];
      for (const row of body ? elementsIn(body) : []) {
        elementsIn(row).forEach((cell, index) => {
          cell.properties["data-label"] = headings[index];
        });
      }
    }
  };
}

const COMPONENTS: Components = {
  h1: ({ children }) => <h2 className="mt-10 text-3xl">{children}</h2>,
  h2: ({ children }) => (
    <h3 id={sectionId(textOf(children))} className="mt-11 border-t border-rule pt-6 text-2xl">
      {children}
    </h3>
  ),
  h3: ({ children }) => <h4 className="mt-7 font-display text-xl">{children}</h4>,
  h4: ({ children }) => <h5 className="mt-6 font-semibold">{children}</h5>,
  p: ({ children }) => <p className="mt-4">{children}</p>,
  ul: ({ children }) => <ul className="mt-4 list-disc space-y-2 pl-5 marker:text-edge">{children}</ul>,
  ol: ({ children, start }) => (
    <ol start={start} className="mt-4 list-decimal space-y-5 pl-6 marker:text-graphite marker:tabular-nums">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="pl-1 [&>p:first-child]:mt-0">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="mt-4 border-l-2 border-rule pl-5 [&>:first-child]:mt-0">{children}</blockquote>
  ),
  strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
  hr: () => <hr className="mt-10 border-rule" />,
  a: ({ children, href }) => (
    <a href={href} className="text-ink underline decoration-ink/40 underline-offset-4 hover:decoration-ink">
      {children}
    </a>
  ),
  code: ({ children }) => <InlineCode>{children}</InlineCode>,
  pre: ({ children }) => (
    <pre className="mt-4 rounded-sm bg-well p-4 text-sm whitespace-pre-wrap">
      {isValidElement<{ children?: ReactNode }>(children) ? children.props.children : children}
    </pre>
  ),
  table: ({ children }) => (
    <div className="mt-5 sm:overflow-x-auto">
      <table className="block w-full border-collapse border-t border-rule text-sm sm:table sm:border-t-0">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className="hidden sm:table-header-group">{children}</thead>,
  tbody: ({ children }) => <tbody className="block sm:table-row-group">{children}</tbody>,
  tr: ({ children }) => <tr className="block border-b border-rule py-2.5 sm:table-row sm:py-0">{children}</tr>,
  th: ({ children, style }) => (
    <th style={style} className="border-b border-edge pr-5 pb-2 text-left align-bottom font-medium [overflow-wrap:normal] text-graphite last:pr-0">
      {children}
    </th>
  ),
  td: ({ children, style, ...cell }) => {
    const heading = (cell as { "data-label"?: string })["data-label"];
    return (
      <td
        data-label={heading || undefined}
        style={style}
        className="block py-0.5 empty:hidden data-label:before:text-graphite data-label:before:content-[attr(data-label)_':_'] sm:table-cell sm:py-2.5 sm:pr-5 sm:align-top sm:[overflow-wrap:normal] sm:empty:table-cell sm:last:pr-0 sm:data-label:before:content-none"
      >
        {children}
      </td>
    );
  },
};

function InlineCode({ children }: { children: ReactNode }) {
  const skill = SKILLS.find((item) => item.command === textOf(children));
  const look = "rounded-[3px] bg-well px-1 py-0.5 box-decoration-clone";
  if (!skill) return <code className={look}>{children}</code>;
  return (
    <Link href={`/skills/${skill.id}`} className="whitespace-nowrap text-ink underline decoration-ink/40 underline-offset-4 hover:decoration-ink">
      <code>{children}</code>
    </Link>
  );
}
