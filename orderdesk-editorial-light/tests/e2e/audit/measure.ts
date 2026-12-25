import type { Page } from "@playwright/test";
import { inspect, type Finding, type TextRun } from "./inspect";

/** Longest page we unfold. Past this, a list only repeats itself. */
const MAX_HEIGHT = 7000;

/** Grows the window until nothing scrolls, so that one look takes in the whole screen. */
export async function unfold(page: Page) {
  const { width, height } = page.viewportSize()!;
  let tall = height;
  for (let pass = 0; pass < 3; pass++) {
    const hidden = await page.evaluate(() =>
      Math.max(
        0,
        ...[document.documentElement, ...document.querySelectorAll("body *")]
          .filter((el) => /auto|scroll/.test(getComputedStyle(el).overflowY) || el === document.documentElement)
          .filter((el) => el.checkVisibility())
          .map((el) => el.scrollHeight - el.clientHeight),
      ),
    );
    if (hidden < 2 || tall >= MAX_HEIGHT) break;
    tall = Math.min(MAX_HEIGHT, tall + hidden);
    await page.setViewportSize({ width, height: tall });
    await settled(page);
  }
}

/** Waits for fonts and for whatever is animating, without guessing how long that takes. */
export async function settled(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    await Promise.all(
      document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {})),
    );
  });
}

/* ------------------------------------------------------------------ */
/* Contrast, from the pixels that were really painted                  */
/* ------------------------------------------------------------------ */

/**
 * The background of a run of text is the commonest colour in its box, wherever
 * that colour came from. The text's own colour is taken from its style, because
 * the edges of letters are blended.
 */
async function contrast(page: Page, texts: TextRun[]): Promise<Finding[]> {
  const png = await page.screenshot({ animations: "disabled", scale: "css" });
  const lab = await page.context().newPage();
  try {
    return await lab.evaluate(
      async ({ base64, texts }) => {
        const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
        const image = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
        const canvas = new OffscreenCanvas(image.width, image.height).getContext("2d", { willReadFrequently: true })!;
        canvas.drawImage(image, 0, 0);

        const luminance = (rgb: number[]) => {
          const [r, g, b] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const poor = new Map<string, string>();
        for (const { where, x, y, width, height, color, large } of texts) {
          const left = Math.max(0, Math.floor(x));
          const top = Math.max(0, Math.floor(y));
          const w = Math.min(image.width - left, Math.ceil(width));
          const h = Math.min(image.height - top, Math.ceil(height));
          if (w < 2 || h < 2) continue;
          const { data } = canvas.getImageData(left, top, w, h);
          const tally = new Map<number, number>();
          for (let i = 0; i < data.length; i += 4) {
            const key = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
            tally.set(key, (tally.get(key) ?? 0) + 1);
          }
          const [common] = [...tally].reduce((a, b) => (b[1] > a[1] ? b : a));
          const under = [common >> 16, (common >> 8) & 255, common & 255];
          const ink = [0, 1, 2].map((i) => color[i] * color[3] + under[i] * (1 - color[3]));
          const [hi, lo] = [luminance(ink), luminance(under)].sort((a, b) => b - a);
          const ratio = (hi + 0.05) / (lo + 0.05);
          if (ratio < (large ? 2.98 : 4.45)) {
            const hex = (rgb: number[]) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
            poor.set(where, `${where}: ${ratio.toFixed(2)} to 1 (${hex(ink)} on ${hex(under)})`);
          }
        }
        return [...poor.values()].map((detail) => ({ rule: "contrast", detail }));
      },
      { base64: png.toString("base64"), texts },
    );
  } finally {
    await lab.close();
  }
}

/* ------------------------------------------------------------------ */
/* Names, as assistive technology hears them                           */
/* ------------------------------------------------------------------ */

const NAMED = new Set([
  "button", "link", "textbox", "searchbox", "combobox", "listbox", "checkbox", "switch", "radio", "slider",
  "spinbutton", "menuitem", "tab", "dialog", "image", "img",
]);

async function unnamed(page: Page): Promise<Finding[]> {
  const session = await page.context().newCDPSession(page);
  try {
    const { nodes } = await session.send("Accessibility.getFullAXTree");
    const bad = nodes.filter((n) => !n.ignored && NAMED.has(String(n.role?.value)) && !String(n.name?.value ?? "").trim());
    const findings: Finding[] = [];
    for (const node of bad) {
      if (node.backendDOMNodeId == null) continue;
      const { outerHTML } = await session.send("DOM.getOuterHTML", { backendNodeId: node.backendDOMNodeId });
      findings.push({ rule: "no-name", detail: `${node.role!.value}: ${outerHTML.replace(/\s+/g, " ").slice(0, 140)}` });
    }
    return findings;
  } finally {
    await session.detach();
  }
}

/* ------------------------------------------------------------------ */
/* Focus                                                               */
/* ------------------------------------------------------------------ */

/**
 * Tabs through the screen the way a keyboard user does. Every stop has to look
 * different while it has focus, be on screen, and lead on to the next one.
 */
export async function walkFocus(page: Page, limit = 160): Promise<{ findings: Finding[]; stops: string[] }> {
  await page.evaluate(() => {
    const scrolled = [...document.querySelectorAll("*")].map((el) => ({ el, top: el.scrollTop, left: el.scrollLeft }));
    /** How a control looks, with the row or field around it, which may be what lights up. */
    const look = (el: Element) => {
      const looks: string[] = [];
      for (let at: Element | null = el, up = 0; at && up < 5; at = at.parentElement, up++) {
        const s = getComputedStyle(at);
        looks.push(s.outlineStyle, s.outlineWidth, s.outlineColor, s.boxShadow, s.borderColor, s.backgroundColor);
      }
      return looks.join("|");
    };
    const active = () => {
      let el = document.activeElement;
      while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
      return el;
    };
    const label = (el: Element) =>
      `<${el.tagName.toLowerCase()}> "${(el.getAttribute("aria-label") || el.textContent || (el as HTMLInputElement).placeholder || "").replace(/\s+/g, " ").trim().slice(0, 60)}"`;
    const walk: { el: Element; focused: string; label: string }[] = [];
    Object.assign(window, {
      auditFocus: () => {
        const el = active();
        if (!el || el === document.body || el === document.documentElement) return null;
        if (walk.some((stop) => stop.el === el)) return { again: true, label: label(el), bad: null };
        const s = getComputedStyle(el);
        walk.push({ el, focused: look(el), label: label(el) });
        const box = el.getBoundingClientRect();
        const x = Math.min(innerWidth - 1, Math.max(0, box.left + box.width / 2));
        const y = Math.min(innerHeight - 1, Math.max(0, box.top + Math.min(box.height / 2, 20)));
        const top = (el.getRootNode() as Document | ShadowRoot).elementFromPoint(x, y);
        const off = box.bottom < 0 || box.top > innerHeight || box.right < 0 || box.left > innerWidth;
        const covered = !off && box.width > 1 && top != null && !el.contains(top) && !top.contains(el) && !top.closest("label");
        // A ring drawn outside the element is lost when a parent cuts it off.
        const reach = s.outlineStyle === "none" ? 0 : parseFloat(s.outlineWidth) + parseFloat(s.outlineOffset);
        let clipped = false;
        for (let at = el.parentElement; at && reach > 0; at = at.parentElement) {
          if (getComputedStyle(at).overflow === "visible") continue;
          const frame = at.getBoundingClientRect();
          const lost = [frame.left - (box.left - reach), box.right + reach - frame.right, frame.top - (box.top - reach), box.bottom + reach - frame.bottom];
          clipped = lost.filter((n) => n > 1).length >= 2 && box.width <= frame.width + 1;
          break;
        }
        return {
          again: false,
          label: label(el),
          bad: off ? "is off screen when focused" : covered ? `is covered by ${label(top!)} when focused` : clipped ? "has its focus ring cut off" : null,
        };
      },
      /** Puts everything back where it was before the walk. */
      auditRest: () => {
        (active() as HTMLElement | null)?.blur();
        for (const { el, top, left } of scrolled) Object.assign(el, { scrollTop: top, scrollLeft: left });
      },
      auditUnlit: () =>
        walk.filter((stop) => stop.el.isConnected && stop.el !== active() && look(stop.el) === stop.focused).map((stop) => stop.label),
    });
  });

  const findings: Finding[] = [];
  const stops: string[] = [];
  for (let i = 0; i < limit; i++) {
    await page.keyboard.press("Tab");
    const stop = await page.evaluate(() =>
      (window as unknown as { auditFocus: () => { again: boolean; label: string; bad: string | null } | null }).auditFocus(),
    );
    if (!stop || stop.again) break;
    stops.push(stop.label);
    if (stop.bad) findings.push({ rule: "focus", detail: `${stop.label} ${stop.bad}` });
  }
  await page.evaluate(() => (window as unknown as { auditRest: () => void }).auditRest());
  const unlit = await page.evaluate(() => (window as unknown as { auditUnlit: () => string[] }).auditUnlit());
  for (const label of unlit) findings.push({ rule: "focus", detail: `${label} looks the same with and without focus` });
  return { findings, stops };
}

/* ------------------------------------------------------------------ */
/* Movement after the first paint                                      */
/* ------------------------------------------------------------------ */

/** Has to be installed before the page loads. */
export const watchShifts = (page: Page) =>
  page.addInitScript(() => {
    const shifts: string[] = [];
    Object.assign(window, { auditShifts: shifts });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & {
        value: number;
        hadRecentInput: boolean;
        sources: { node: Node | null; previousRect: DOMRectReadOnly; currentRect: DOMRectReadOnly }[];
      })[]) {
        if (entry.hadRecentInput || entry.value < 0.004) continue;
        const what = entry.sources
          .map(({ node, previousRect: a, currentRect: b }) => {
            const el = node instanceof Element ? node : node?.parentElement;
            const text = (el?.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 40);
            return `<${el?.tagName.toLowerCase()}> "${text}" from ${Math.round(a.x)},${Math.round(a.y)} to ${Math.round(b.x)},${Math.round(b.y)}`;
          })
          .slice(0, 3);
        shifts.push(`${entry.value.toFixed(3)}: ${what.join("; ")}`);
      }
    }).observe({ type: "layout-shift", buffered: true });
  });

const shifts = (page: Page) =>
  page.evaluate(() => (window as unknown as { auditShifts?: string[] }).auditShifts ?? []);

/* ------------------------------------------------------------------ */

/** Everything we can measure about the screen as it stands. */
export async function audit(page: Page, { touch }: { touch: boolean }): Promise<Finding[]> {
  const moved = (await shifts(page)).map((detail) => ({ rule: "layout-shift", detail }));
  const { findings, texts } = await page.evaluate(inspect, { touch });
  return [...moved, ...findings, ...(await contrast(page, texts)), ...(await unnamed(page))];
}
