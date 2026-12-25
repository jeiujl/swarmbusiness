/** Things that must hold on every page, whatever is on it. Each check returns sentences to act on. */
import { LEFTOVERS } from "./app.mjs";

/** Roles somebody can operate. One without a name is a blank to anyone who cannot see it. */
const OPERATED = new Set([
  "button",
  "checkbox",
  "combobox",
  "link",
  "listbox",
  "menuitem",
  "menuitemcheckbox",
  "menuitemradio",
  "option",
  "radio",
  "searchbox",
  "slider",
  "spinbutton",
  "switch",
  "tab",
  "textbox",
]);
/** These need a name as well, because there can be several and only the name tells them apart. */
const NAMED = new Set([
  ...OPERATED,
  "dialog",
  "alertdialog",
  "image",
  "img",
  "radiogroup",
  "table",
]);

/** The start of an element's markup, enough to find it in the source. */
const MARKUP = `function () {
  const html = this.outerHTML ?? this.parentElement?.outerHTML ?? "";
  return html.replace(/\\s+/g, " ").slice(0, 160);
}`;

/** Controls and pictures the browser itself has no name for. */
export async function withoutNames(page) {
  const devtools = await page.context().newCDPSession(page);
  try {
    const { nodes } = await devtools.send("Accessibility.getFullAXTree");
    const blank = nodes.filter(
      (node) =>
        !node.ignored &&
        NAMED.has(node.role?.value) &&
        !node.name?.value?.trim() &&
        node.backendDOMNodeId !== undefined,
    );
    return await Promise.all(
      blank.map(async (node) => {
        const { object } = await devtools.send("DOM.resolveNode", {
          backendNodeId: node.backendDOMNodeId,
        });
        const { result } = await devtools.send("Runtime.callFunctionOn", {
          objectId: object.objectId,
          functionDeclaration: MARKUP,
          returnByValue: true,
        });
        return `A ${node.role.value} without a name: ${result.value}`;
      }),
    );
  } finally {
    await devtools.detach();
  }
}

/** Two elements with one id break labels, and links to a place on the page. */
export function repeatedIds(page) {
  return page.evaluate(() => {
    const seen = new Map();
    for (const { id } of document.querySelectorAll("[id]")) seen.set(id, (seen.get(id) ?? 0) + 1);
    return [...seen]
      .filter(([, times]) => times > 1)
      .map(([id, times]) => `${times} elements have the id ${id}`);
  });
}

/** Labels, descriptions and the like that point at an element that is not there. */
export function danglingReferences(page) {
  return page.evaluate(() =>
    [
      "for",
      "aria-labelledby",
      "aria-describedby",
      "aria-controls",
      "aria-owns",
      "aria-details",
    ].flatMap((name) =>
      [...document.querySelectorAll(`[${name}]`)].flatMap((element) =>
        element
          .getAttribute(name)
          .split(/\s+/)
          // A closed menu or listbox is not on the page, and its button still says which one it opens.
          .filter((id) => id && !document.getElementById(id) && element.ariaExpanded !== "false")
          .map(
            (id) =>
              `${name} points at ${id}, which is not there: ${element.outerHTML.slice(0, 120)}`,
          ),
      ),
    ),
  );
}

/** The page itself never moves sideways. A table that has to can scroll in its own box. */
export function sidewaysScroll(page) {
  return page.evaluate(() => {
    const { scrollWidth, clientWidth } = document.documentElement;
    if (scrollWidth <= clientWidth) return [];
    const widest = [...document.body.querySelectorAll("*")]
      .map((element) => ({ element, right: element.getBoundingClientRect().right }))
      .filter(({ right }) => right > clientWidth + 0.5)
      .sort((a, b) => b.right - a.right)
      .at(0);
    const what = widest ? `, because of ${widest.element.outerHTML.slice(0, 160)}` : "";
    return [`The page is ${scrollWidth} wide in a window of ${clientWidth}${what}`];
  });
}

/** One heading that names the page. */
export async function headings(page) {
  const levels = await page
    .locator("h1, h2, h3, h4, h5, h6")
    .filter({ visible: true })
    .evaluateAll((all) =>
      all.map((each) => ({ level: Number(each.tagName[1]), text: each.textContent })),
    );
  const problems = [];
  const first = levels.filter(({ level }) => level === 1);
  if (first.length !== 1) problems.push(`There are ${first.length} main headings, not one`);
  levels.forEach(({ level, text }, index) => {
    const before = levels[index - 1]?.level ?? 0;
    if (level > before + 1)
      problems.push(`The heading "${text}" skips from level ${before} to ${level}`);
  });
  return problems;
}

/** Half-filled templates and broken sums, in the text and in the words for screen readers. */
export async function leftovers(page) {
  const lines = await page.evaluate(() => {
    const spoken = [...document.querySelectorAll("[aria-label], [title], [alt], [aria-valuetext]")];
    return [
      ...document.body.innerText.split("\n"),
      ...spoken.flatMap((each) =>
        ["aria-label", "title", "alt", "aria-valuetext"].map(
          (name) => each.getAttribute(name) ?? "",
        ),
      ),
    ];
  });
  return [...new Set(lines.filter((line) => LEFTOVERS.test(line)))].map(
    (line) => `Reads "${line.trim()}"`,
  );
}

/** All of the above. Empty when there is nothing to fix. */
export async function audit(page) {
  const found = [];
  for (const check of [
    sidewaysScroll,
    withoutNames,
    repeatedIds,
    danglingReferences,
    headings,
    leftovers,
  ]) {
    found.push(...(await check(page)));
  }
  return found;
}
