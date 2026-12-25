/** One thing that is wrong, or might be, on one screen. */
export interface Finding {
  rule: string;
  detail: string;
}

/** A run of text on screen, for the contrast check that works from pixels. */
export interface TextRun {
  where: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Red, green, blue and alpha, with the opacity of everything around it applied. */
  color: [number, number, number, number];
  large: boolean;
}

export interface PageReport {
  findings: Finding[];
  texts: TextRun[];
}

/**
 * Measures the screen from inside the page. Playwright sends the source of this
 * function to the browser, so it can use nothing from outside itself.
 */
export function inspect({ touch }: { touch: boolean }): PageReport {
  const findings: Finding[] = [];
  const report = (rule: string, detail: string) => {
    if (!findings.some((f) => f.rule === rule && f.detail === detail)) findings.push({ rule, detail });
  };

  /* What is on top: an open dialog makes everything behind it inert. */
  const modal = [...document.querySelectorAll<HTMLElement>("dialog[open]")].filter((d) => d.matches(":modal")).at(-1);
  const root: HTMLElement = modal ?? document.body;

  const squeeze = (text: string | null | undefined) => (text ?? "").replace(/\s+/g, " ").trim();
  const short = (text: string, max = 64) => (text.length > max ? `${text.slice(0, max - 1)}\u2026` : text);
  const labelOf = (el: Element) => {
    const by = (el.getAttribute("aria-labelledby") ?? "").split(" ").map((id) => document.getElementById(id)?.textContent);
    const labels = [...((el as HTMLInputElement).labels ?? [])].map((label) => label.textContent);
    return squeeze(el.getAttribute("aria-label")) || squeeze(by.join(" ")) || squeeze(labels.join(" ")) || squeeze(el.textContent);
  };

  function where(el: Element): string {
    const place = el.parentElement?.closest("[data-line-row],[data-tour],[aria-label],dialog,table,nav,header,footer,section");
    const near = place
      ? ` in ${place.getAttribute("data-line-row") ?? place.getAttribute("data-tour") ?? (place.getAttribute("aria-label") || place.tagName.toLowerCase())}`
      : "";
    return `<${el.tagName.toLowerCase()}> "${short(labelOf(el))}"${near}`;
  }

  const visible = (el: Element) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  /** Hidden from sight on purpose, for screen readers only. */
  const readerOnly = (el: Element) => {
    for (let at: Element | null = el; at && at !== root; at = at.parentElement) {
      const { clipPath, clip, position } = getComputedStyle(at);
      if (position === "absolute" && (clipPath === "inset(50%)" || clip === "rect(0px, 0px, 0px, 0px)")) return true;
    }
    return false;
  };

  /* ---------------------------------------------------------------- */
  /* Text                                                              */
  /* ---------------------------------------------------------------- */

  interface Run {
    el: HTMLElement;
    text: string;
    rects: DOMRect[];
  }
  const runs: Run[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement;
    const text = squeeze(node.textContent);
    if (!el || !text || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|OPTION|TITLE)$/.test(el.tagName)) continue;
    if (!visible(el) || readerOnly(el)) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()].filter((r) => r.width > 0.5 && r.height > 0.5);
    if (rects.length > 0) runs.push({ el, text, rects });
  }

  const canvas = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true })!;
  const colors = new Map<string, [number, number, number, number]>();
  function rgba(css: string): [number, number, number, number] {
    const known = colors.get(css);
    if (known) return known;
    canvas.clearRect(0, 0, 1, 1);
    canvas.fillStyle = css;
    canvas.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
    const color: [number, number, number, number] = [r, g, b, a / 255];
    colors.set(css, color);
    return color;
  }
  function opacityOf(el: Element): number {
    let opacity = 1;
    for (let at: Element | null = el; at; at = at.parentElement) opacity *= Number(getComputedStyle(at).opacity);
    return opacity;
  }
  const disabled = (el: Element) => el.closest(":disabled, [aria-disabled=true]") != null;

  const texts: TextRun[] = [];
  function addText(el: Element, css: string, size: number, weight: number, rects: DOMRect[]) {
    if (disabled(el)) return;
    const [r, g, b, a] = rgba(css);
    const large = size >= 24 || (size >= 18.66 && weight >= 700);
    for (const { x, y, width, height } of rects) {
      texts.push({ where: where(el), x, y, width, height, color: [r, g, b, a * opacityOf(el)], large });
    }
  }

  for (const { el, text, rects } of runs) {
    const style = getComputedStyle(el);
    const scale = el instanceof SVGGraphicsElement ? (el.getScreenCTM()?.a ?? 1) : 1;
    const size = parseFloat(style.fontSize) * scale;
    if (size < 11.9) report("small-text", `${size.toFixed(1)}px: "${short(text)}"`);
    addText(el, el instanceof SVGElement ? style.fill : style.color, size, Number(style.fontWeight), rects);
  }
  for (const field of root.querySelectorAll<HTMLInputElement>("input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=file]), textarea, select")) {
    if (!visible(field) || readerOnly(field)) continue;
    const empty = "placeholder" in field && !field.value && field.placeholder;
    const style = getComputedStyle(field, empty ? "::placeholder" : null);
    if (field.value || empty) addText(field, style.color, parseFloat(style.fontSize), Number(style.fontWeight), [field.getBoundingClientRect()]);
  }

  /* ---------------------------------------------------------------- */
  /* Fitting                                                           */
  /* ---------------------------------------------------------------- */

  const page = document.documentElement;
  if (page.scrollWidth > page.clientWidth) report("overflow", `the page is ${page.scrollWidth - page.clientWidth}px too wide`);
  const main = document.querySelector("main");
  if (main && main.scrollWidth > main.clientWidth) {
    const edge = main.getBoundingClientRect().right;
    const widest = [...main.querySelectorAll("*")]
      .filter((el) => visible(el) && el.getBoundingClientRect().right > edge + 1)
      .at(-1);
    report("overflow", `main is ${main.scrollWidth - main.clientWidth}px too wide${widest ? `, because of ${where(widest)}` : ""}`);
  }

  const readable = (el: Element) => {
    for (let at: Element | null = el, up = 0; at && up < 5; at = at.parentElement, up++) {
      if (at.getAttribute("title") || at.getAttribute("aria-describedby")) return true;
    }
    return false;
  };
  for (const { el, text, rects } of runs) {
    for (let at: HTMLElement | null = el; at && at !== root; at = at.parentElement) {
      const { overflowX, overflowY } = getComputedStyle(at);
      if (overflowX === "visible" && overflowY === "visible") continue;
      const box = at.getBoundingClientRect();
      const wide = /hidden|clip/.test(overflowX) && rects.some((r) => r.left < box.right - 1 && r.right > box.right + 1.5);
      const tall = /hidden|clip/.test(overflowY) && rects.some((r) => r.top < box.bottom - 2 && r.bottom > box.bottom + 3);
      const lost = /hidden|clip/.test(overflowY) && rects.some((r) => r.top >= box.bottom - 2);
      if ((wide || tall || lost) && !readable(el)) {
        report("cut-off", `"${short(text, 90)}" does not fit, and there is no way to read the rest`);
      }
      break;
    }
  }

  /* Two pieces of text printed over each other. */
  const boxes = runs
    .flatMap(({ el, text, rects }) => rects.map((rect) => ({ el, text, rect })))
    .filter(({ rect }) => rect.bottom > 0 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth)
    .sort((a, b) => a.rect.top - b.rect.top);
  const opaque = (el: Element) => {
    const { backgroundColor, backgroundImage } = getComputedStyle(el);
    return backgroundImage !== "none" || rgba(backgroundColor)[3] > 0.9;
  };
  for (let i = 0; i < boxes.length; i++) {
    const a = boxes[i];
    for (let j = i + 1; j < boxes.length && boxes[j].rect.top < a.rect.bottom - 3; j++) {
      const b = boxes[j];
      if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const left = Math.max(a.rect.left, b.rect.left);
      const right = Math.min(a.rect.right, b.rect.right);
      const top = Math.max(a.rect.top, b.rect.top);
      const bottom = Math.min(a.rect.bottom, b.rect.bottom);
      if (right - left < 3 || bottom - top < 4) continue;
      const stack = document.elementsFromPoint((left + right) / 2, (top + bottom) / 2);
      const [first, second] = [stack.indexOf(a.el), stack.indexOf(b.el)].sort((x, y) => x - y);
      if (first < 0 || stack.slice(first, second).some(opaque)) continue;
      report("overlap", `"${short(a.text, 40)}" and "${short(b.text, 40)}" are printed over each other`);
    }
  }

  /* ---------------------------------------------------------------- */
  /* Controls                                                          */
  /* ---------------------------------------------------------------- */

  const CONTROLS =
    "a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=link], [role=tab], [role=checkbox], [role=switch], [role=slider], [role=menuitem], [role=option]";
  const controls = [...root.querySelectorAll<HTMLElement>(CONTROLS)].filter(
    (el) => visible(el) && !readerOnly(el) && !disabled(el) && !el.closest("[inert]"),
  );
  const inline = (el: HTMLElement) =>
    getComputedStyle(el).display === "inline" && squeeze(el.parentElement?.textContent).length > squeeze(el.textContent).length + 12;
  const hits = (el: HTMLElement, x: number, y: number) => {
    const at = document.elementFromPoint(x, y);
    if (!at) return false;
    const label = at.closest("label");
    return el === at || el.contains(at) || (label != null && (label.contains(el) || label.htmlFor === el.id));
  };

  for (const el of controls) {
    const box = el.getBoundingClientRect();
    if (box.width < 1 || box.height < 1) continue;
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
    const top = document.elementFromPoint(x, y);
    if (!hits(el, x, y) && !el.contains(top) && !top?.contains(el)) {
      report("covered", `${where(el)} is covered by ${top ? where(top) : "nothing we can see"}`);
    }
    if (touch && !inline(el)) {
      const wide = box.width >= 39.5 || (hits(el, x - 19, y) && hits(el, x + 19, y));
      const tall = box.height >= 39.5 || (hits(el, x, y - 19) && hits(el, x, y + 19));
      if (!wide || !tall) {
        report("tap-target", `${where(el)} is ${Math.round(box.width)} by ${Math.round(box.height)}px`);
      }
    }
  }

  /* The outline of a field has to stand out from the page: 3 to 1. */
  const luminance = ([r, g, b]: number[]) => {
    const [x, y, z] = [r, g, b].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * x + 0.7152 * y + 0.0722 * z;
  };
  const over = (top: number[], under: number[]) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3]));
  const contrast = (a: number[], b: number[]) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  function behind(el: Element): number[] {
    const layers: number[][] = [];
    for (let at = el.parentElement; at; at = at.parentElement) {
      const color = rgba(getComputedStyle(at).backgroundColor);
      if (color[3] > 0) layers.push(color);
      if (color[3] === 1) break;
    }
    return layers.reduceRight((under, color) => over(color, under), [255, 255, 255]);
  }
  for (const el of controls.filter((c) => /^(INPUT|SELECT|TEXTAREA)$/.test(c.tagName))) {
    const style = getComputedStyle(el);
    if (parseFloat(style.borderTopWidth) === 0 || style.appearance === "auto") continue;
    const under = behind(el);
    const ratio = contrast(over(rgba(style.borderTopColor), under), under);
    if (ratio < 2.95) report("field-outline", `${where(el)} has an outline of ${ratio.toFixed(2)} to 1`);
  }

  /* ---------------------------------------------------------------- */
  /* Structure                                                         */
  /* ---------------------------------------------------------------- */

  const seen = new Map<string, number>();
  for (const { id } of document.querySelectorAll("[id]")) seen.set(id, (seen.get(id) ?? 0) + 1);
  for (const [id, times] of seen) if (times > 1) report("duplicate-id", `${id} is used ${times} times`);

  const headings = [...root.querySelectorAll("h1, h2, h3, h4, h5, h6")].filter((el) => visible(el));
  const h1 = headings.filter((el) => el.tagName === "H1").length;
  if (!modal && h1 !== 1) report("headings", `${h1} first-level headings`);
  let last = modal ? 1 : 0;
  for (const heading of headings) {
    const level = Number(heading.tagName[1]);
    if (level > last + 1) report("headings", `jumps from level ${last} to ${level} at "${short(labelOf(heading))}"`);
    last = level;
  }

  for (const img of root.querySelectorAll("img:not([alt])")) report("image-alt", where(img));

  /* ---------------------------------------------------------------- */
  /* Words and style the brief rules out                               */
  /* ---------------------------------------------------------------- */

  const contractor = (el: Element) =>
    el.closest("[data-line-mark], q, pre, blockquote") != null || /Source Serif|Courier/i.test(getComputedStyle(el).fontFamily.split(",")[0]);
  const RULED_OUT: [rule: string, pattern: RegExp][] = [
    ["broken-value", /\b(undefined|null|NaN|Infinity)\b|\[object|Invalid Date|\$-|-\$0\.00|\bn\/a%/],
    ["plural", /(^|[^\d.,/-])1 (lines|items|days|requests|quotes|fixes|hours|minutes|accounts|units|seconds|branches|prices|orders)\b/],
    ["leftover", /\b(TODO|TBD|FIXME|STUB|STARTER|lorem ipsum)\b/i],
    ["middle-dot", /\s\u00b7\s/],
    ["dash", /\u2014|\s\u2013\s/],
    ["exclamation", /[a-z)]!(\s|$)/i],
    ["emoji", /\p{Extended_Pictographic}(?<![\u00a9\u00ae\u2122])/u],
    ["fluff", /\b(seamless|supercharge|magic|smart|effortless|unlock|leverage|streamline|revolution|cutting-edge|empower|AI|powered by|oops|sorry|whoops)/i],
    ["vocabulary", /\bRFQs?\b(?!-\d)|\bstand-ins?\b|\balternates?\b/i],
  ];
  for (const { el, text } of runs) {
    if (contractor(el)) continue;
    for (const [rule, pattern] of RULED_OUT) {
      if (pattern.test(text) && !(rule === "fluff" && /\bAI[A-Z]|[A-Z]{2}\s/.test(text) && !/[a-z]/.test(text))) {
        report(rule, `"${short(text, 90)}"`);
      }
    }
    if (/[\u2190-\u21ff\u279c]/.test(text) && el.closest("a, button")) report("arrow", `"${short(text)}"`);
    const { textTransform } = getComputedStyle(el);
    if (textTransform === "uppercase") report("capitals", `"${short(text)}"`);
  }

  return { findings, texts };
}
