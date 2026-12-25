import type { Page } from "@playwright/test";

export type Rule =
  | "sideways-scroll"
  | "cut-by-screen"
  | "cut-text"
  | "text-outside-box"
  | "text-over-text"
  | "text-hidden"
  | "covered"
  | "slides-over"
  | "overlap"
  | "small-target"
  | "hidden-focus"
  | "image"
  | "headings"
  | "duplicate-id";

export type Flaw = { rule: Rule; where: string; detail: string };

/** Something the audit would report that is meant to be that way. */
export type Allowed = { rule: Rule; within: string; why: string };

/**
 * Everything wrong with the layout as it is on screen right now. While a dialog
 * is open only the dialog counts, because that's all anyone can reach.
 */
export async function audit(page: Page, allow: readonly Allowed[] = []): Promise<Flaw[]> {
  await still(page);
  return page.evaluate(inspect, { allow: allow.map(({ rule, within }) => ({ rule, within })) });
}

/** One line per flaw, so a failing test says what to fix. */
export const readable = (flaws: Flaw[]) => flaws.map((f) => `${f.rule}: ${f.where}: ${f.detail}`);

/**
 * How long the companion stays with one new row before it moves on to the next.
 * Right after a conversation, nothing moving for a moment doesn't mean it's done.
 */
export const BETWEEN_ROWS = 1_300;

/** Resolves once nothing has moved, appeared or gone for this many milliseconds. */
export async function still(page: Page, calm = 200) {
  await page.evaluate(async (calm) => {
    await document.fonts.ready;
    const frame = () => new Promise(requestAnimationFrame);
    const picture = () => {
      let sum = `${document.documentElement.scrollHeight}`;
      for (const el of document.querySelectorAll("[data-testid], [data-message-id], [data-item-id], [role=dialog], [role=alertdialog], header, footer, section, h1, h2")) {
        const { x, y, width, height } = el.getBoundingClientRect();
        sum += `|${Math.round(x)},${Math.round(y)},${Math.round(width)},${Math.round(height)}`;
      }
      return sum;
    };
    /** Something fading or growing in, rather than something that never ends or that follows the scrolling. */
    const changing = () =>
      document.getAnimations().some((a) => a.playState === "running" && a.timeline === document.timeline && a.effect?.getComputedTiming().endTime !== Infinity);
    const from = performance.now();
    let last = picture();
    for (let since = from; performance.now() - since < calm && performance.now() - from < 4000 + calm; ) {
      await frame();
      const next = picture();
      if (next !== last || changing()) since = performance.now();
      last = next;
    }
  }, calm);
}

/*
 * Runs in the page, so it can't use anything from outside itself.
 *
 * It never yields: the page is scrolled about to see what a tap would hit, then
 * put back, and none of the page's own scroll or visibility handlers get to see it.
 */
function inspect({ allow }: { allow: { rule: Rule; within: string }[] }): Flaw[] {
  type Box = { left: number; top: number; right: number; bottom: number };
  type Run = { el: Element; node: Text; box: Box };

  const root = document.documentElement;
  const width = root.clientWidth;
  const height = window.innerHeight;
  const minTarget = matchMedia("(any-pointer: coarse)").matches ? 44 : 24;
  const CONTROLS =
    'a[href], button, input:not([type="hidden"]), select, textarea, summary, [contenteditable="true"], ' +
    '[role="button"], [role="link"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], [role="menuitem"], [role="option"], [role="slider"]';

  const flaws: Flaw[] = [];
  const report = (rule: Rule, el: Element, detail: string) => {
    if (allow.some((a) => a.rule === rule && el.closest(a.within))) return;
    const flaw = { rule, where: name(el), detail };
    if (!flaws.some((f) => f.rule === rule && f.where === flaw.where && f.detail === detail)) flaws.push(flaw);
  };

  function name(el: Element): string {
    const label = el.getAttribute("aria-labelledby")?.split(" ").map((id) => document.getElementById(id)?.textContent).join(" ");
    const words = (label ?? el.getAttribute("aria-label") ?? el.getAttribute("alt") ?? el.textContent ?? "").replace(/\s+/g, " ").trim();
    const hook = ["data-testid", "data-preset", "data-card", "data-item", "id"].find((a) => el.hasAttribute(a));
    const self = `${el.tagName.toLowerCase()}${hook ? `[${hook}=${el.getAttribute(hook)}]` : ""}${words ? ` “${words.slice(0, 48)}${words.length > 48 ? "…" : ""}”` : ""}`;
    const home = el.parentElement?.closest("[data-testid], [role=dialog], section[id], header, footer");
    if (!home) return self;
    const place = home.getAttribute("data-testid") ?? (home.id ? `#${home.id}` : (home.getAttribute("aria-label") ?? home.tagName.toLowerCase()));
    return `${self} in ${place}`;
  }

  /* What's on screen */

  const styles = new Map<Element, CSSStyleDeclaration>();
  const css = (el: Element) => {
    let s = styles.get(el);
    if (!s) styles.set(el, (s = getComputedStyle(el)));
    return s;
  };

  const ancestors = (el: Element) => {
    const all: Element[] = [];
    for (let a: Element | null = el; a && a !== root; a = a.parentElement) all.push(a);
    return all;
  };

  /** Text for screen readers only: an absolutely placed speck. */
  const speck = (el: Element) => {
    const { width: w, height: h } = el.getBoundingClientRect();
    return css(el).position === "absolute" && w <= 2 && h <= 2;
  };
  const shown = (el: Element) =>
    el.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true }) && !ancestors(el).some(speck);

  const dialogs = [...document.querySelectorAll('dialog[open], [role="dialog"][aria-modal="true"], [role="alertdialog"][aria-modal="true"]')].filter(shown);
  const scope = dialogs.at(-1) ?? document.body;

  const scrolls = (el: Element, axis: "x" | "y") => {
    const s = css(el);
    return axis === "x"
      ? /auto|scroll/.test(s.overflowX) && el.scrollWidth > el.clientWidth + 1
      : /auto|scroll/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 1;
  };

  /** Fixed and absolute children are placed by one of these, not by their parent. */
  const placesFixed = (s: CSSStyleDeclaration) =>
    [s.transform, s.translate, s.scale, s.rotate, s.filter, s.backdropFilter, s.perspective].some((v) => v && v !== "none") ||
    /transform|translate|scale|rotate|filter|perspective/.test(s.willChange) ||
    /paint|layout|strict|content/.test(s.contain);

  type Edge = { by: Element; x: boolean; y: boolean; box: Box };
  /** Everything that could cut off part of `el`, and whether scrolling would bring that part back. */
  function edges(el: Element) {
    const cuts: Edge[] = [];
    let place = "static";
    let reachX = false;
    let reachY = false;
    for (const a of ancestors(el)) {
      if (a === document.body) break;
      const s = css(a);
      if (place === "fixed" ? !placesFixed(s) : place === "absolute" ? s.position === "static" && !placesFixed(s) : false) continue;
      reachX ||= scrolls(a, "x");
      reachY ||= scrolls(a, "y");
      const x = !reachX && /hidden|clip/.test(s.overflowX);
      const y = !reachY && /hidden|clip/.test(s.overflowY);
      if (x || y) cuts.push({ by: a, x, y, box: a.getBoundingClientRect() });
      place = s.position;
    }
    return { cuts, reachX, reachY, fixed: place === "fixed" };
  }

  const runs: Run[] = [];
  const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    const el = node.parentElement;
    if (!el || !node.data.trim() || el.closest("script, style, noscript, option, textarea, svg") || !shown(el)) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const { left, top, right, bottom } of range.getClientRects()) {
      if (right - left > 1 && bottom - top > 1) runs.push({ el, node, box: { left, top, right, bottom } });
    }
  }

  const pen = document.createElement("canvas").getContext("2d");
  /** The letters themselves. A line's own box is taller than anything drawn in it. */
  function ink({ el, node, box }: Run): Box {
    const s = css(el);
    if (!pen) return box;
    pen.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    let line = "";
    const range = document.createRange();
    for (let i = 0; i < node.length; i++) {
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const r = range.getClientRects()[0];
      if (r && r.top < box.bottom - 1 && r.bottom > box.top + 1) line += node.data[i];
    }
    const m = pen.measureText(line.trim() || node.data);
    const zoom = (box.bottom - box.top) / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent);
    const baseline = box.top + m.fontBoundingBoxAscent * zoom;
    return {
      left: box.left,
      right: box.right,
      top: baseline - m.actualBoundingBoxAscent * zoom,
      bottom: baseline + m.actualBoundingBoxDescent * zoom,
    };
  }

  const px = (n: number) => `${Math.round(n)}px`;
  const past = (inner: Box, outer: Box, axis: "x" | "y") =>
    axis === "x"
      ? Math.max(outer.left - inner.left, inner.right - outer.right)
      : Math.max(outer.top - inner.top, inner.bottom - outer.bottom);
  const apart = (a: Box, b: Box) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;

  /* Text that's cut off, sticks out of its box, or runs off the screen */

  const screen: Box = { left: 0, top: 0, right: width, bottom: height };
  const shortened = (el: Element) => ancestors(el).some((a) => css(a).textOverflow === "ellipsis" || !/^(none|)$/.test(css(a).webkitLineClamp));
  const painted = (s: CSSStyleDeclaration) =>
    !/^(transparent|rgba\(.*, 0\))$/.test(s.backgroundColor) || s.backgroundImage !== "none" || (parseFloat(s.borderTopWidth) > 0 && s.borderTopStyle !== "none");

  for (const run of runs) {
    const { cuts, reachX, reachY, fixed } = edges(run.el);
    if (cuts.some((c) => (c.x || c.y) && apart(run.box, c.box))) continue;

    const suspects = cuts.filter((c) => (c.x && past(run.box, c.box, "x") > 1) || (c.y && past(run.box, c.box, "y") > 1));
    if (suspects.length && !shortened(run.el)) {
      const letters = ink(run);
      // Out of the box altogether, like the figure a dial has rolled past, is hidden rather than cut.
      if (suspects.some((c) => apart(letters, c.box))) continue;
      for (const c of suspects) {
        const x = c.x ? past(letters, c.box, "x") : 0;
        const y = c.y ? past(letters, c.box, "y") : 0;
        if (x > 1 || y > 1) report("cut-text", run.el, `${px(Math.max(x, y))} cut off ${x > y ? "sideways" : "top or bottom"} by ${name(c.by)}`);
      }
    }

    const box = ancestors(run.el).find((a) => a === document.body || painted(css(a)) || /absolute|fixed/.test(css(a).position));
    if (box && box !== document.body && painted(css(box)) && !scrolls(box, "x") && !scrolls(box, "y")) {
      const frame = box.getBoundingClientRect();
      if (past(run.box, frame, "x") > 1 || past(run.box, frame, "y") > 3) {
        const letters = ink(run);
        const out = Math.max(past(letters, frame, "x"), past(letters, frame, "y"));
        if (out > 1) report("text-outside-box", run.el, `sticks ${px(out)} out of ${name(box)}`);
      }
    }

    const beside = run.box.right <= 0 || run.box.left >= width;
    if (!beside && !reachX && !cuts.some((c) => c.x) && past(run.box, screen, "x") > 1) {
      report("cut-by-screen", run.el, `${px(past(run.box, screen, "x"))} past the side of a ${width}px screen`);
    }
    if (fixed && !reachY && !apart(run.box, screen) && past(run.box, screen, "y") > 1) {
      report("cut-by-screen", run.el, `${px(past(ink(run), screen, "y"))} past the top or bottom of the screen`);
    }
  }

  for (const field of scope.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input[placeholder], textarea[placeholder]")) {
    if (!pen || field.value || !shown(field)) continue;
    const s = getComputedStyle(field, "::placeholder");
    pen.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    const words = pen.measureText(field.placeholder).width + (parseFloat(s.letterSpacing) || 0) * field.placeholder.length;
    const room = field.clientWidth - parseFloat(css(field).paddingLeft) - parseFloat(css(field).paddingRight);
    if (words > room + 1) report("cut-text", field, `the placeholder needs ${px(words)} and has ${px(room)}`);
  }

  /* Things that make the page, or a list inside it, wider than it should be */

  if (root.scrollWidth > width + 1) {
    const wide = [...document.body.querySelectorAll("*")].filter((el) => {
      const r = el.getBoundingClientRect();
      if (r.right <= width + 1 || r.width === 0) return false;
      const { cuts, reachX } = edges(el);
      return !reachX && !cuts.some((c) => c.x);
    });
    // Whatever is inside them is only wide because they are.
    const outer = wide.filter((el) => !wide.some((o) => o !== el && o.contains(el)));
    for (const el of outer.slice(0, 5)) {
      report("sideways-scroll", el, `reaches ${px(el.getBoundingClientRect().right)} on a ${width}px screen${shown(el) ? "" : ", though nobody can see it"}`);
    }
    if (!outer.length) report("sideways-scroll", root, `the page is ${px(root.scrollWidth)} wide on a ${width}px screen`);
  }
  for (const el of scope.querySelectorAll("*")) {
    if (scrolls(el, "x") && scrolls(el, "y") && shown(el)) report("sideways-scroll", el, `a list that scrolls down also scrolls ${px(el.scrollWidth - el.clientWidth)} sideways`);
  }

  /* From here on the page gets scrolled about, so remember where everything was */

  const places = [root, ...document.querySelectorAll("*")].filter((el) => el.scrollTop || el.scrollLeft).map((el) => [el, el.scrollLeft, el.scrollTop] as const);
  const touched = new Set<Element>();
  const reveal = (el: Element, block: ScrollLogicalPosition = "center") => {
    for (const a of ancestors(el)) if (a.scrollHeight > a.clientHeight || a.scrollWidth > a.clientWidth) touched.add(a);
    el.scrollIntoView({ block, inline: "center", behavior: "instant" });
    return el.getBoundingClientRect();
  };

  const scroller = (el: Element) => ancestors(el).slice(1).find((a) => a !== document.body && (scrolls(a, "x") || scrolls(a, "y"))) ?? root;
  const layer = (el: Element) => ancestors(el).find((a) => /fixed|sticky/.test(css(a).position)) ?? root;
  const together = (a: Element, b: Element) => scroller(a) === scroller(b) && layer(a) === layer(b);

  /* Controls that are covered, too small, on top of each other, or can be focused where nobody can see them */

  const controls = [...scope.querySelectorAll<HTMLElement>(CONTROLS)].filter(
    (el) => shown(el) && !el.closest("[inert]") && !el.matches(":disabled, [aria-disabled=true]") && css(el).pointerEvents !== "none",
  );
  const at = (el: Element, x: number, y: number) => {
    const hit = document.elementFromPoint(x, y);
    if (!hit) return null;
    return el === hit || el.contains(hit) || (hit.closest("label") as HTMLLabelElement | null)?.control === el ? el : hit;
  };
  const inSentence = (el: Element) => {
    const words = (el.parentElement?.textContent ?? "").trim().length;
    return css(el).display === "inline" && words > (el.textContent ?? "").trim().length + 8;
  };

  const boxes = new Map(controls.map((el) => [el, el.getBoundingClientRect()] as const));
  for (const [i, a] of controls.entries()) {
    for (const b of controls.slice(i + 1)) {
      const p = boxes.get(a);
      const q = boxes.get(b);
      if (!p || !q || a.contains(b) || b.contains(a) || !together(a, b)) continue;
      const w = Math.min(p.right, q.right) - Math.max(p.left, q.left);
      const h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
      if (w > 2 && h > 2) report("overlap", a, `overlaps ${name(b)} by ${px(w)} by ${px(h)}`);
    }
  }

  /** What a tap on it hits instead, at five spots spread over it. */
  const missed = (el: Element, r: DOMRect) => {
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const spots = [[cx, cy], [cx - r.width / 4, cy], [cx + r.width / 4, cy], [cx, cy - r.height / 4], [cx, cy + r.height / 4]];
    return spots.map(([x, y]) => at(el, x, y)).filter((hit) => hit !== el);
  };

  const skipLink = document.querySelector('body a[href^="#"]');
  for (const el of controls) {
    let r = reveal(el);
    const seen = !apart(r, screen);
    if (!seen) {
      if (el !== skipLink && el.tabIndex >= 0) report("hidden-focus", el, "can be reached with the Tab key but is off the screen");
      continue;
    }
    if (r.width < 1 || r.height < 1) continue;
    const others = missed(el, r);
    if (others.length >= 3) {
      // Something that floats over a list is only in the way if no amount of scrolling gets the control out from behind it.
      const free = (["start", "end"] as const).some((block) => missed(el, (r = reveal(el, block))).length < 3);
      if (!free) {
        report("covered", el, `a tap lands on ${others[0] ? name(others[0]) : "nothing"}`);
        continue;
      }
    }
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    if ((r.width < minTarget - 1 || r.height < minTarget - 1) && !inSentence(el)) {
      // Whole pixels would lose up to one on either side.
      const step = 0.5;
      const reach = (dx: number, dy: number) => {
        let n = 0;
        while (n < minTarget && at(el, cx + dx * (n + step), cy + dy * (n + step)) === el) n += step;
        return n;
      };
      const w = Math.max(r.width, reach(-1, 0) + reach(1, 0) + step);
      const h = Math.max(r.height, reach(0, -1) + reach(0, 1) + step);
      if (w < minTarget - 1 || h < minTarget - 1) report("small-target", el, `${px(w)} by ${px(h)}, needs ${minTarget}px each way`);
    }
  }

  /* Something pinned that slides over what comes after it, which no single screenful would show */

  for (const pin of scope.querySelectorAll("*")) {
    if (css(pin).position !== "sticky" || !shown(pin)) continue;
    const view = scroller(pin);
    const size = pin.getBoundingClientRect();
    // A bar or a heading along the top is there for things to pass under.
    if (size.width > view.clientWidth * 0.8 && size.height < view.clientHeight * 0.25) continue;
    if (view !== root) touched.add(view);
    const within = (el: Element | Range): Box => {
      const { left, right, top, bottom } = el.getBoundingClientRect();
      return { left, right, top: top + view.scrollTop, bottom: bottom + view.scrollTop };
    };
    view.scrollTo({ top: 0, behavior: "instant" });
    const first = within(pin);
    view.scrollTo({ top: view.scrollHeight, behavior: "instant" });
    const last = within(pin);
    const way: Box = { left: first.left + 1, right: first.right - 1, top: Math.min(first.top, last.top) + 1, bottom: Math.max(first.bottom, last.bottom) - 1 };
    const under = runs.find(({ el, node }) => {
      if (pin.contains(el) || scroller(el) !== view || layer(el) !== (pin.parentElement ? layer(pin.parentElement) : root)) return false;
      const range = document.createRange();
      range.selectNodeContents(node);
      return !apart(within(range), way);
    });
    if (under) report("slides-over", pin, `passes over ${name(under.el)} on the way down`);
  }

  /* Text on top of other text with nothing solid in between, and text with something solid on top of it */

  const core = ({ box }: Run): Box => {
    const h = box.bottom - box.top;
    return { left: box.left + 1, right: box.right - 1, top: box.top + h * 0.25, bottom: box.bottom - h * 0.25 };
  };
  for (const [el, left, top] of places) el.scrollTo({ left, top, behavior: "instant" });
  for (const el of touched) if (!places.some(([p]) => p === el)) el.scrollTo({ left: 0, top: 0, behavior: "instant" });
  if (!places.some(([p]) => p === root)) window.scrollTo({ left: 0, top: 0, behavior: "instant" });

  const everything = document.createElement("style");
  everything.textContent = "* { pointer-events: auto !important }";
  const hides = (el: Element) => {
    const s = css(el);
    const alpha = Number(/rgba?\([^)]*?,\s*([\d.]+)\)$/.exec(s.backgroundColor)?.[1] ?? (s.backgroundColor === "transparent" ? 0 : 1));
    return alpha >= 0.8 || s.backgroundImage !== "none" || (s.backdropFilter && s.backdropFilter !== "none") || el.matches("img, video, canvas");
  };
  const cores = runs.map((run) => ({ run, c: core(run) })).sort((a, b) => a.c.top - b.c.top);
  const startX = window.scrollX;
  const startY = window.scrollY;
  /** What's painted at a point that was measured before anything was scrolled, topmost first. */
  const stackAt = (el: Element, x: number, y: number) => {
    if (layer(el) === root && (y < 0 || y >= height)) window.scrollTo({ left: startX, top: startY + y - height / 2, behavior: "instant" });
    const stack = document.elementsFromPoint(x - (window.scrollX - startX), y - (window.scrollY - startY));
    if (window.scrollY !== startY) window.scrollTo({ left: startX, top: startY, behavior: "instant" });
    return stack;
  };
  document.head.append(everything);

  for (const [i, a] of cores.entries()) {
    for (let j = i + 1; j < cores.length && cores[j].c.top < a.c.bottom; j++) {
      const b = cores[j];
      const w = Math.min(a.c.right, b.c.right) - Math.max(a.c.left, b.c.left);
      const h = Math.min(a.c.bottom, b.c.bottom) - Math.max(a.c.top, b.c.top);
      if (w <= 2 || h <= 2 || a.run.el === b.run.el || !together(a.run.el, b.run.el)) continue;
      const stack = stackAt(a.run.el, Math.max(a.c.left, b.c.left) + w / 2, Math.max(a.c.top, b.c.top) + h / 2);
      const [first, second] = [stack.indexOf(a.run.el), stack.indexOf(b.run.el)].sort((p, q) => p - q);
      if (first >= 0 && !stack.slice(first, second).some(hides)) report("text-over-text", a.run.el, `runs into ${name(b.run.el)}`);
    }
  }

  for (const { run, c } of cores) {
    const { el } = run;
    for (const share of [0.04, 0.5, 0.96]) {
      const stack = stackAt(el, c.left + (c.right - c.left) * share, (c.top + c.bottom) / 2);
      const above = stack.slice(0, Math.max(0, stack.indexOf(el))).find((x) => !x.contains(el) && !el.contains(x) && together(x, el) && hides(x));
      if (!above) continue;
      report("text-hidden", el, `is partly behind ${name(above)}`);
      break;
    }
  }
  everything.remove();

  /* Pictures, headings and ids */

  for (const img of scope.querySelectorAll("img")) {
    if (!shown(img)) continue;
    const s = css(img);
    if (!img.hasAttribute("alt")) report("image", img, "has no alt text");
    if (img.complete && !img.naturalWidth) report("image", img, `didn’t load: ${img.currentSrc || img.src}`);
    const sized = (img.hasAttribute("width") && img.hasAttribute("height")) || s.position === "absolute" || s.aspectRatio !== "auto";
    if (!sized) report("image", img, "has no dimensions, so the page jumps when it loads");
  }

  if (!dialogs.length) {
    const heads = [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")].filter((h) => shown(h) && !h.closest("[aria-hidden=true], [inert]"));
    const tops = heads.filter((h) => h.tagName === "H1");
    if (tops.length !== 1) report("headings", tops[1] ?? document.body, `${tops.length} main headings on the page, expected one`);
    heads.forEach((h, i) => {
      const level = Number(h.tagName[1]);
      const before = i ? Number(heads[i - 1].tagName[1]) : 0;
      if (level > before + 1) report("headings", h, `a level ${level} heading right after ${before ? `level ${before}` : "nothing"}`);
    });
  }

  const ids = new Map<string, Element[]>();
  for (const el of document.querySelectorAll("[id]")) ids.set(el.id, [...(ids.get(el.id) ?? []), el]);
  for (const [id, all] of ids) if (all.length > 1) report("duplicate-id", all[1], `id “${id}” is used ${all.length} times`);

  return flaws;
}
