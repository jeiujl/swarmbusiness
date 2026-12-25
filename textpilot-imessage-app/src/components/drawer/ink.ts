import type { Part } from "./companion";
import { isCalm, land } from "./springs";

/** What a row does when it's written, and when it's marked. */

/** How long a mark stays wet. */
const WET = 1500;

/** The lines a piece of text runs over, as boxes. */
function linesOf(el: Element): DOMRect[] {
  const range = document.createRange();
  range.selectNodeContents(el);
  const lines: DOMRect[] = [];
  for (const box of range.getClientRects()) {
    const last = lines.at(-1);
    if (box.width < 1) continue;
    if (last && Math.abs(last.top - box.top) < 4) lines[lines.length - 1] = new DOMRect(last.x, last.y, box.right - last.x, last.height);
    else lines.push(box);
  }
  return lines;
}

/** Goes over the words with a yellow pen, a line at a time, and lets it dry. */
export function mark(row: HTMLElement, parts: readonly Part[], wait: number) {
  const page = row.querySelector<HTMLElement>(".drawer-fact");
  if (!page) return;
  for (const wet of page.querySelectorAll(".drawer-marker")) wet.remove();
  const origin = page.getBoundingClientRect();
  const calm = isCalm();
  let delay = calm ? 0 : wait;
  row.dataset.lit = "";

  for (const part of parts) {
    const text = page.querySelector(`[data-part="${part}"]`);
    for (const line of text ? linesOf(text) : []) {
      const stroke = document.createElement("span");
      stroke.className = "drawer-marker";
      stroke.ariaHidden = "true";
      stroke.style.cssText = `left:${line.x - origin.x - 3}px;top:${line.y - origin.y - 1}px;width:${line.width + 6}px;height:${line.height + 2}px`;
      page.append(stroke);
      const draw = calm ? 160 : 150 + line.width * 0.8;
      stroke.animate(calm ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
        duration: draw, delay, easing: "cubic-bezier(0.3, 0.1, 0.2, 1)", fill: "backwards",
      });
      stroke.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, delay: delay + draw + WET, easing: "ease-in", fill: "forwards" }).onfinish = () => {
        stroke.remove();
        if (!page.querySelector(".drawer-marker")) delete row.dataset.lit;
      };
      if (!calm) delay += draw * 0.7;
    }
  }
}

export type Arrival = {
  play: () => void;
  /** Skip to the end: it has been there all along. */
  finish: () => void;
};

/** A row coming in from the phone's side. It waits, unseen, until it's told to play. */
export function arrival(row: HTMLElement): Arrival {
  const calm = isCalm();
  const all: Animation[] = [];
  const add = (el: Element | null, frames: Keyframe[], options: KeyframeAnimationOptions) => {
    const run = el?.animate(frames, { fill: "backwards", ...options });
    run?.pause();
    if (run) all.push(run);
  };
  const fade: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];

  const body = row.querySelector(".drawer-body");
  add(body ?? row, fade, { duration: calm ? 160 : 180, delay: calm ? 0 : 70 });
  if (!calm) add(body, [{ transform: "translateX(-12px)" }, { transform: "translateX(0)" }], { ...land, delay: 70 });
  // The topic or the day may have been there already, beside the row this one has pushed down.
  const name = (el: Element | null | undefined) => el?.querySelector(".drawer-lead > .sr-only")?.textContent;
  const same = name(row) !== undefined && name(row) === name(row.nextElementSibling);
  if (!same) add(row.querySelector(".drawer-lead"), fade, { duration: 200, delay: calm ? 0 : 70 });
  if (row.dataset.touched) add(row, [{ transform: calm ? "none" : "scaleY(0)", opacity: calm ? 0 : 1 }, { transform: "none", opacity: 1 }], { ...land, delay: calm ? 0 : 160, pseudoElement: "::before" });

  return { play: () => all.forEach((a) => a.play()), finish: () => all.forEach((a) => a.finish()) };
}

/** A count rolling over to its next number. */
export function roll(el: HTMLElement, was: number, is: number) {
  if (isCalm()) return void el.animate([{ opacity: 0.2 }, { opacity: 1 }], 200);
  const up = is > was ? 1 : -1;
  const old = document.createElement("span");
  old.className = "drawer-count-old";
  old.ariaHidden = "true";
  old.textContent = String(was);
  el.parentElement!.append(old);
  old.animate([{ transform: "none", opacity: 1 }, { transform: `translateY(${-70 * up}%)`, opacity: 0 }], { duration: 200, easing: "ease-in", fill: "forwards" }).onfinish = () => old.remove();
  el.animate([{ transform: `translateY(${70 * up}%)`, opacity: 0 }, { transform: "none", opacity: 1 }], { ...land, delay: 60, fill: "backwards" });
}
