import { BUBBLE } from "@/lib/bubble";
import { CARD_RADIUS, type Stage } from "./stage";

/*
 * How things that nobody threw get into the thread: a message grows out of the
 * dots that announced it, and small print fades in.
 */

/** The typing bubble, as it is drawn in messages.css. */
const PILL = { width: 59, height: 40, radius: 20 };

const shapeOf = (row: HTMLElement) => row.querySelector<HTMLElement>("[data-shape]");

/**
 * The dots become the message. Its real bubble is opened up from the size of
 * the typing bubble, while the dots fade out on top of it and the words fade in.
 */
export function outOfDots(stage: Stage, row: HTMLElement, dots: readonly number[]) {
  const shape = shapeOf(row);
  const hold = shape?.parentElement;
  if (!shape || !hold) return;
  const plain = shape.classList.contains("bubble");
  const bare = shape.classList.contains("phone-emoji");

  const ghost = document.createElement("span");
  ghost.className = "phone-dots";
  ghost.dataset.ghost = bare ? "whole" : "dots";
  ghost.setAttribute("aria-hidden", "true");
  for (const opacity of dots) {
    const dot = document.createElement("i");
    dot.style.opacity = String(opacity);
    ghost.append(dot);
  }
  hold.append(ghost);
  ghost.addEventListener("animationend", (e) => {
    if (e.target === ghost) ghost.remove();
  });

  if (bare) {
    shape.animate([{ opacity: 0, transform: "scale(0.4)" }, { opacity: 1, transform: "none" }], { duration: 420, easing: SPRING, fill: "backwards", delay: 60 });
    return;
  }

  stage.unfold(
    shape,
    PILL,
    { width: shape.offsetWidth, height: shape.offsetHeight, radius: plain ? BUBBLE.radius : CARD_RADIUS },
    "left",
    shape.dataset.tail === "true",
  );
  if (plain) {
    shape.firstElementChild?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: 100, easing: "ease-out", fill: "backwards" });
    return;
  }
  // A card or a photo comes up from under the grey of the typing bubble.
  const veil = document.createElement("span");
  veil.className = "phone-veil";
  veil.setAttribute("aria-hidden", "true");
  shape.append(veil);
  veil.addEventListener("animationend", () => veil.remove());
}

/** The same spring the page's CSS uses for small pops. */
export const SPRING = "linear(0, 0.035 2.1%, 0.281 6.7%, 0.723 12.9%, 0.938 16.7%, 1.077, 1.149 24.3%, 1.163, 1.154 29.9%, 1.051 39.6%, 0.991, 0.974 53.8%, 0.997 69.8%, 1.004 83.8%, 1)";

/** A message that nobody was seen typing. */
export function pop(row: HTMLElement) {
  const shape = shapeOf(row);
  if (!shape) return;
  const mine = row.dataset.from === "me";
  shape.style.transformOrigin = mine ? "100% 100%" : "0 100%";
  shape
    .animate([{ opacity: 0, transform: "scale(0.86)" }, { opacity: 1, offset: 0.3 }, { opacity: 1, transform: "none" }], { duration: 420, easing: SPRING })
    .finished.then(() => (shape.style.transformOrigin = ""))
    .catch(() => {});
}

export function fade(row: HTMLElement) {
  row.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 360, delay: 120, easing: "ease-out", fill: "backwards" });
}

/** What the thread no longer needs fades out where it stood, while the rest closes up. */
export function leaveBehind(el: HTMLElement, app: HTMLElement, scale: number) {
  const box = el.getBoundingClientRect();
  if (!box.width || !app.isConnected) return;
  const home = app.getBoundingClientRect();
  const copy = el.cloneNode(true) as HTMLElement;
  for (const hook of ["data-row", "data-testid", "role", "aria-label"]) copy.removeAttribute(hook);
  copy.dataset.leaving = "";
  copy.inert = true;
  copy.style.left = `${(box.left - home.left) / scale}px`;
  copy.style.top = `${(box.top - home.top) / scale}px`;
  copy.style.width = `${box.width / scale}px`;
  app.append(copy);
  copy.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170, easing: "ease-out", fill: "forwards" }).finished.then(() => copy.remove(), () => copy.remove());
}
