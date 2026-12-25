import type { Part } from "./companion";
import { isCalm, land, settle } from "./springs";

/** What a row does when it's written, and when it's marked. */

/** The lines a piece of text runs over, as boxes. */
function linesOf(el: HTMLElement): DOMRect[] {
  const range = document.createRange();
  range.selectNodeContents(el);
  const lines: DOMRect[] = [];
  // It may still be on its way to its place in the row. An important style beats an animation, so this is where it will be.
  const block = el.parentElement!;
  block.style.setProperty("transform", "none", "important");
  for (const box of range.getClientRects()) {
    const last = lines.at(-1);
    if (box.width < 1) continue;
    if (last && Math.abs(last.top - box.top) < 4) lines[lines.length - 1] = new DOMRect(last.x, last.y, box.right - last.x, last.height);
    else lines.push(box);
  }
  block.style.removeProperty("transform");
  return lines;
}

/** Draws one stroke for each line of text, a line at a time, and takes them away once they've dried. Says how long it all takes. */
function draw(
  page: HTMLElement,
  parts: readonly Part[],
  { pen, wait, wet, box }: { pen: string; wait: number; /** How long it stays before it fades. */ wet: number; box: (line: DOMRect) => DOMRect },
  done: () => void,
): number {
  for (const old of page.querySelectorAll(`.${pen}`)) old.remove();
  const origin = page.getBoundingClientRect();
  const calm = isCalm();
  const fade = 900;
  let delay = calm ? 0 : wait;
  let end = 0;

  for (const part of parts) {
    const text = page.querySelector<HTMLElement>(`[data-part="${part}"]`);
    for (const line of text ? linesOf(text) : []) {
      const { x, y, width, height } = box(line);
      const stroke = document.createElement("span");
      stroke.className = pen;
      stroke.ariaHidden = "true";
      stroke.style.cssText = `left:${x - origin.x}px;top:${y - origin.y}px;width:${width}px;height:${height}px`;
      page.append(stroke);
      const time = calm ? 160 : 150 + line.width * 0.8;
      stroke.animate(calm ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
        duration: time, delay, easing: "cubic-bezier(0.3, 0.1, 0.2, 1)", fill: "backwards",
      });
      stroke.animate([{ opacity: 1 }, { opacity: 0 }], { duration: fade, delay: delay + time + wet, easing: "ease-in", fill: "forwards" }).onfinish = () => {
        stroke.remove();
        if (!page.querySelector(`.${pen}`)) done();
      };
      end = delay + time + wet + fade;
      if (!calm) delay += time * 0.7;
    }
  }
  return end;
}

/** Goes over the words with a yellow pen. */
export function mark(row: HTMLElement, parts: readonly Part[], wait: number) {
  const page = row.querySelector<HTMLElement>(".drawer-fact");
  if (!page) return;
  row.dataset.lit = "";
  draw(page, parts, { pen: "drawer-marker", wait, wet: 1500, box: (l) => new DOMRect(l.x - 3, l.y - 1, l.width + 6, l.height + 2) }, () => delete row.dataset.lit);
}

/** Runs the pen under a fact the reply is leaning on, with a word in the margin where its topic was. */
export function underline(row: HTMLElement) {
  const page = row.querySelector<HTMLElement>(".drawer-fact");
  if (!page || page.querySelector(".drawer-used")) return;
  const word = document.createElement("span");
  word.className = "drawer-used";
  word.ariaHidden = "true";
  word.textContent = "Used";
  const duration = draw(page, ["title"], { pen: "drawer-under", wait: 0, wet: 2600, box: (l) => new DOMRect(l.x, l.bottom - 2, l.width, 2.5) }, () => word.remove());
  page.append(word);
  // One leaves the margin before the other comes into it, at both ends.
  const [out, on, off, back] = [120 / duration, 340 / duration, 1 - 480 / duration, 1 - 300 / duration];
  const aside = isCalm() ? "none" : "translateX(5px)";
  word.animate(
    [{ opacity: 0, transform: aside }, { opacity: 0, transform: aside, offset: out }, { opacity: 1, transform: "none", offset: on }, { opacity: 1, transform: "none", offset: off }, { opacity: 0, transform: "none", offset: back }, { opacity: 0 }],
    { duration, fill: "both" },
  );
  row.querySelector(".drawer-lead > [aria-hidden]")?.animate([{ opacity: 1 }, { opacity: 0, offset: out }, { opacity: 0, offset: back }, { opacity: 1 }], { duration });
}

/**
 * A row coming in from the phone's side. The rows below uncover it as they make
 * room, so it's never on top of them. It waits, unseen, until what this returns
 * is called, and the counts it adds to wait with it.
 */
export function arrival(row: HTMLElement, wait: number, counts: Iterable<Element>): () => void {
  const calm = isCalm();
  const all: Animation[] = [];
  const add = (el: Element | null, frames: Keyframe[], { delay = 0, ...options }: KeyframeAnimationOptions) => {
    const run = el?.animate(frames, { fill: "backwards", delay: calm ? 0 : wait + delay, ...options });
    run?.pause();
    if (run) all.push(run);
  };
  const fade: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];

  const body = row.querySelector(".drawer-body");
  add(body ?? row, fade, { duration: calm ? 160 : 180, delay: 50 });
  // The topic or the day may have been there already, beside the row this one has pushed down.
  const name = (el: Element | null | undefined) => el?.querySelector(".drawer-lead > .sr-only")?.textContent;
  const same = name(row) !== undefined && name(row) === name(row.nextElementSibling);
  if (!same) add(row.querySelector(".drawer-lead"), fade, { duration: 200, delay: 50 });
  if (calm) {
    if (row.dataset.pen) add(row, fade, { duration: 160, pseudoElement: "::before" });
  } else {
    add(body, [{ transform: "translateX(-12px)" }, { transform: "translateX(0)" }], { ...land, delay: 50 });
    // The row is a window sliding down, with everything in it held still.
    const height = row.offsetHeight;
    const hold: Keyframe[] = [{ translate: `0 ${height}px` }, { translate: "0 0" }];
    row.dataset.arriving = "";
    add(row, [{ translate: `0 ${-height}px` }, { translate: "0 0" }], settle);
    all.at(-1)!.onfinish = () => delete row.dataset.arriving;
    for (const el of row.children) add(el, hold, settle);
    add(row, hold, { ...settle, pseudoElement: "::before" });
  }

  for (const count of counts) {
    for (const run of count.getAnimations({ subtree: true })) {
      run.pause();
      all.push(run);
    }
  }

  return () => {
    // Two rows can share a count, and it only goes up once.
    for (const run of all) if (run.playState === "paused") run.play();
  };
}

/** Filled in at once and ticked, and a moment later no louder than anything else that's done. */
export function tick(box: SVGElement) {
  if (isCalm()) return;
  const [circle, check] = box.children;
  box.animate([{ transform: "scale(0.8)" }, { transform: "scale(1)" }], land);
  circle.animate(
    [{ fill: "transparent" }, { fill: "var(--ink)", stroke: "var(--ink)", offset: 0.09 }, { fill: "var(--ink)", stroke: "var(--ink)", offset: 0.65 }, {}],
    1500,
  );
  check.animate([{ strokeDashoffset: 13 }, { strokeDashoffset: 0 }], { duration: 200, delay: 60, easing: "cubic-bezier(0.32, 0.72, 0, 1)", fill: "backwards" });
}

/** A count rolling over to its next number. */
export function roll(el: HTMLElement, was: number, is: number) {
  // The last change is still waiting to be seen. When it is, it goes straight to this number.
  if (el.getAnimations().some((a) => a.playState === "paused")) return;
  if (isCalm()) return void el.animate([{ opacity: 0.2 }, { opacity: 1 }], 200);
  const up = is > was ? 1 : -1;
  const old = document.createElement("span");
  old.className = "drawer-count-old";
  old.ariaHidden = "true";
  old.textContent = String(was);
  el.parentElement!.append(old);
  old.animate([{ transform: "none", opacity: 1 }, { transform: `translateY(${-0.6 * up}em)`, opacity: 0 }], { duration: 200, easing: "ease-in", fill: "forwards" }).onfinish = () => old.remove();
  el.animate([{ transform: `translateY(${0.6 * up}em)`, opacity: 0 }, { transform: "none", opacity: 1 }], { ...land, delay: 60, fill: "backwards" });
}
