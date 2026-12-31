import type { Page } from "@playwright/test";
import { inspect, type Finding, type TextRun } from "./inspect";

/** Longest page we unfold. Past this, a list only repeats itself. */
const MAX_HEIGHT = 7000;

/** Grows the window until nothing scrolls, so that one look takes in the whole screen. */
export async function unfold(page: Page) {
  // The pointer still rests where the last click was. Something else will be under it now, and show its tooltip.
  await page.mouse.move(0, 0);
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

/** Waits for what is still being worked out, for fonts and for whatever is animating, without guessing how long that takes. */
export async function settled(page: Page) {
  // Words that hold a place are there and cannot be seen.
  await page.waitForFunction(() => {
    const held = [...document.querySelectorAll<HTMLElement>("main [aria-hidden]")].filter((el) => el.checkVisibility());
    return !held.some((el) => el.textContent!.trim() !== "" && getComputedStyle(el).color === "rgba(0, 0, 0, 0)");
  });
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

/** The light around a step of a pitch dims the rest of the page on purpose. Its words are judged without that. */
const shade = (page: Page, visibility: "hidden" | "") =>
  page.evaluate((visibility) => {
    for (const svg of document.querySelectorAll("svg")) {
      const { position, pointerEvents } = getComputedStyle(svg);
      if (position === "fixed" && pointerEvents === "none") svg.style.visibility = visibility;
    }
  }, visibility);

/**
 * The background of a run of text is the commonest colour in its box, wherever
 * that colour came from. The text's own colour is taken from its style, because
 * the edges of letters are blended.
 */
async function contrast(page: Page, texts: TextRun[]): Promise<Finding[]> {
  await shade(page, "hidden");
  const png = await page.screenshot({ animations: "disabled", scale: "css" });
  await shade(page, "");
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
    /** What may lie over a control: its own label, and notices, which leave by themselves. */
    const PASSING = "label, [aria-label=Notifications]";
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
      auditFocus: async () => {
        const el = active();
        if (!el || el === document.body || el === document.documentElement) return null;
        if (walk.some((stop) => stop.el === el)) return { again: true, label: label(el), bad: null };
        // Rings may fade in. What counts is what they end up as.
        const finite = document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity);
        await Promise.all(finite.map((a) => a.finished.catch(() => {})));
        const s = getComputedStyle(el);
        walk.push({ el, focused: look(el), label: label(el) });
        const box = el.getBoundingClientRect();
        // The middle of the part that is in view: a region can be taller than the window.
        const x = (Math.max(0, box.left) + Math.min(innerWidth, box.right)) / 2;
        const y = (Math.max(0, box.top) + Math.min(innerHeight, box.bottom)) / 2;
        const top = (el.getRootNode() as Document | ShadowRoot).elementFromPoint(x, y);
        const off = box.bottom < 0 || box.top > innerHeight || box.right < 0 || box.left > innerWidth;
        const covered =
          !off && box.width > 1 && s.pointerEvents !== "none" && top != null && !el.contains(top) && !top.contains(el) && !top.closest(PASSING);
        // A ring drawn outside the element is lost when a parent cuts it off.
        const reach = s.outlineStyle === "none" ? 0 : parseFloat(s.outlineWidth) + parseFloat(s.outlineOffset);
        let clipped = false;
        for (let at = el.parentElement; at && reach > 0; at = at.parentElement) {
          if (getComputedStyle(at).overflow === "visible") continue;
          const frame = at.getBoundingClientRect();
          const sides = [
            { past: frame.left - box.left, length: box.height },
            { past: box.right - frame.right, length: box.height },
            { past: frame.top - box.top, length: box.width },
            { past: box.bottom - frame.bottom, length: box.width },
          ];
          const lost = sides.reduce((sum, { past, length }) => sum + (past + reach > 1 ? length : 0), 0);
          clipped = lost > box.width + box.height - 1 && box.width <= frame.width + 1;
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
      (window as unknown as { auditFocus: () => Promise<{ again: boolean; label: string; bad: string | null } | null> }).auditFocus(),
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
/* Clicks                                                              */
/* ------------------------------------------------------------------ */

/**
 * Presses a few controls of every kind with a real mouse. A control that slides
 * away between press and release never gets its click, because the browser gives
 * it to whatever lies around both places. The clicks are caught, so nothing
 * happens on the screen beyond the press itself.
 */
export async function pressControls(page: Page): Promise<Finding[]> {
  const count = await page.evaluate(() => {
    const top = [...document.querySelectorAll("dialog[open], [popover=auto]")]
      .filter((el) => el.matches(":modal, :popover-open"))
      .at(-1);
    const kinds = new Map<string, Element[]>();
    for (const el of (top ?? document).querySelectorAll("button:enabled, a[href], summary, input[type=checkbox]")) {
      if (el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
        const kind = `${el.tagName} ${el.className}`;
        kinds.set(kind, [...(kinds.get(kind) ?? []), el]);
      }
    }
    const picks = [...kinds.values()].flatMap((same) => [
      ...new Set([same[0], same[same.length >> 1], same[same.length - 1]]),
    ]);
    let clicked: EventTarget | null = null;
    const caught = (event: Event) => {
      clicked = event.target;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    window.addEventListener("click", caught, true);
    Object.assign(window, {
      auditSpot: (i: number) => {
        const box = picks[i].getBoundingClientRect();
        const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
        clicked = null;
        return picks[i].contains(document.elementFromPoint(x, y)) ? { x, y } : null;
      },
      auditMissed: (i: number) => {
        if (clicked instanceof Node && picks[i].contains(clicked)) return null;
        const name = picks[i].getAttribute("aria-label") || picks[i].textContent || "";
        return `<${picks[i].tagName.toLowerCase()}> "${name.replace(/\s+/g, " ").trim().slice(0, 60)}"`;
      },
      auditRelease: () => window.removeEventListener("click", caught, true),
    });
    return picks.length;
  });

  type Press = {
    auditSpot: (i: number) => { x: number; y: number } | null;
    auditMissed: (i: number) => string | null;
    auditRelease: () => void;
  };
  const findings: Finding[] = [];
  for (let i = 0; i < count; i++) {
    const spot = await page.evaluate((i) => (window as unknown as Press).auditSpot(i), i);
    if (!spot) continue;
    await page.mouse.move(spot.x, spot.y);
    await page.mouse.down();
    // Long enough for the page to answer the press, as it is with a hand on the mouse.
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    await page.mouse.up();
    const missed = await page.evaluate((i) => (window as unknown as Press).auditMissed(i), i);
    if (missed) findings.push({ rule: "press", detail: `${missed} moves away when it is pressed, and the click is lost` });
  }
  await page.evaluate(() => (window as unknown as Press).auditRelease());
  return findings;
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
