import { BUBBLE } from "@/lib/bubble";
import type { Origin } from "@/lib/sim/store";
import { advance, clamp, mix, ramp, type Mover, type SpringShape } from "./spring";
import type { Stage } from "./stage";

/*
 * A text leaving wherever it was written and becoming a bubble in the thread.
 *
 * The real bubble is already in place, hidden. A copy flies over the page, above
 * everything, and aims at the real one on every frame, so it lands exactly even
 * if the thread is still making room or the page is scrolling. The swap at the
 * end happens between two frames of the same picture.
 */

/**
 * tint: from an unsent text on the page or under the thread.
 * draft: out of the composer, where it is only words until it's sent.
 */
export type Look = "tint" | "draft";

type Middle = { x: number; y: number };

const middle = (r: Origin): Middle => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
/** Up and back down again over the course of a flight. */
const bell = (p: number) => 4 * clamp(p, 0, 1) * (1 - clamp(p, 0, 1));

function layer(className: string) {
  const el = document.createElement("div");
  el.className = className;
  return el;
}

/** Long trips take a little longer, but never in proportion. */
const pace = (distance: number): SpringShape => ({ response: clamp(0.4 + distance / 3600, 0.4, 0.62), damping: 0.86 });

function launch(
  stage: Stage,
  shape: HTMLElement,
  body: HTMLElement,
  { distance, draw, landed }: { distance: number; draw: (across: number, down: number, age: number) => void; landed: () => void },
) {
  const across: Mover = { x: 0, v: 0 };
  const down: Mover = { x: 0, v: 0 };
  const spring = pace(distance);
  // Sets off upward faster than sideways, which is what bends the path.
  const steep = { ...spring, response: spring.response * 0.9 };
  let age = 0;
  let over = false;
  const near = 0.4 / Math.max(distance, 40);

  body.setAttribute("aria-hidden", "true");
  document.body.append(body);
  shape.style.visibility = "hidden";

  const land = () => {
    if (over) return;
    over = true;
    body.remove();
    shape.style.visibility = "";
    landed();
  };
  draw(0, 0, 0);
  stage.add((dt) => {
    if (over) return false;
    age += dt;
    advance(across, 1, spring, dt);
    advance(down, 1, steep, dt);
    const settled = [across, down].every((m) => Math.abs(m.x - 1) < near && Math.abs(m.v) < near * 14);
    if (settled || age > 1.6 || !shape.isConnected) {
      land();
      return false;
    }
    draw(across.x, down.x, age);
    return true;
  });
  return land;
}

/** Fly a text into its bubble. Returns a way to finish early. */
export function flyText(stage: Stage, bubble: HTMLElement, from: Origin, look: Look, landed: () => void) {
  const to = bubble.getBoundingClientRect();
  const width = bubble.offsetWidth;
  const height = bubble.offsetHeight;
  const scale = to.width / width;
  /** An emoji on its own has no bubble. It grows to full size on the way. */
  const bare = !bubble.classList.contains("bubble");

  const body = layer("phone-flight");
  const shadow = layer("phone-flight-shadow");
  const blue = bubble.cloneNode(true) as HTMLElement;
  blue.style.cssText += ";position:absolute;inset:0;max-width:none;clip-path:none;visibility:visible";
  const ink = layer("bubble phone-flight-ink");
  ink.dataset.tone = look;
  ink.dataset.tail = "false";
  const words = document.createElement("span");
  words.className = "phone-text";
  words.textContent = bubble.textContent;
  ink.append(words);
  body.append(shadow, blue, ink);

  const set = bare ? { size: scale / 3, width, height, there: true } : settingOf(ink, from, look === "draft" ? [scale] : [1, scale]);
  // Words don't rewrap in the air. Each copy keeps the lines it has on the ground.
  if (!bare) (blue.firstElementChild as HTMLElement).style.width = `${width - BUBBLE.padX * 2}px`;
  words.style.width = `${Math.ceil(set.width - BUBBLE.padX * 2) + 1}px`;
  // Tapped on something shorter than the text it stands for: it grows out of the spot instead.
  const start = set.there ? set : { size: scale * 0.5, width, height };

  const a = middle(from);
  const b = middle(to);
  const distance = Math.hypot(b.x - a.x, b.y - a.y);
  const far = ramp(distance, 60, 420);
  const lean = clamp((b.x - a.x) / 170, -4.5, 4.5) * far;
  const rise = far * clamp(distance * 0.13, 0, 76);

  return launch(stage, bubble, body, {
    distance,
    landed,
    draw(across, down, age) {
      const aim = middle(bubble.getBoundingClientRect());
      const x = mix(a.x, aim.x, across);
      const y = mix(a.y, aim.y, down) - rise * bell(down);
      const w = mix(start.width, width, clamp(across, 0, 1));
      const h = mix(start.height, height, clamp(down, 0, 1));
      const s = mix(start.size, scale, clamp(across, 0, 1)) * (1 + 0.05 * bell(across) * (0.35 + 0.65 * far));
      body.style.width = `${w.toFixed(2)}px`;
      body.style.height = `${h.toFixed(2)}px`;
      body.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) rotate(${(lean * bell(across)).toFixed(2)}deg) scale(${s.toFixed(4)}) translate(-50%,-50%)`;
      body.style.opacity = String(set.there ? 1 : ramp(age, 0, 0.09));
      const sent = bare || !set.there ? 1 : look === "tint" ? ramp(age, 0.02, 0.2) : ramp(age, 0, 0.11);
      blue.style.opacity = String(sent);
      ink.style.opacity = String(1 - sent);
      shadow.style.opacity = String(bare ? 0 : bell(across) * (0.25 + 0.75 * far));
      body.style.setProperty("--tail", String(ramp(across, 0.55, 0.96)));
    },
  });
}

/** A photo sent along with a text: small in the hand, full size in the thread. */
export function flyPhoto(stage: Stage, photo: HTMLElement, from: Origin, landed: () => void) {
  const to = photo.getBoundingClientRect();
  const scale = to.width / photo.offsetWidth;
  const body = layer("phone-flight");
  const copy = photo.cloneNode(true) as HTMLElement;
  copy.style.cssText += ";visibility:visible;clip-path:none";
  const shadow = layer("phone-flight-shadow");
  body.append(shadow, copy);
  body.style.width = `${photo.offsetWidth}px`;
  body.style.height = `${photo.offsetHeight}px`;

  const a = { x: from.x + from.width * 0.86, y: from.y - 6 };
  const b = middle(to);
  const distance = Math.hypot(b.x - a.x, b.y - a.y);

  return launch(stage, photo, body, {
    distance,
    landed,
    draw(across, down, age) {
      const aim = middle(photo.getBoundingClientRect());
      const x = mix(a.x, aim.x, across);
      const y = mix(a.y, aim.y, down) - 60 * bell(down);
      const s = scale * mix(0.16, 1, across);
      body.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) rotate(${(-9 * (1 - clamp(across, 0, 1))).toFixed(2)}deg) scale(${s.toFixed(4)}) translate(-50%,-50%)`;
      body.style.opacity = String(ramp(age, 0, 0.09));
      shadow.style.opacity = String(bell(across));
    },
  });
}

/**
 * How the words were set where they came from: at the page's size, or shrunk
 * with the phone. Whichever fills the same space is the one.
 */
function settingOf(ink: HTMLElement, from: Origin, sizes: number[]) {
  const probe = ink.cloneNode(true) as HTMLElement;
  probe.style.cssText = "position:absolute;visibility:hidden;left:0;top:0;max-width:none";
  document.body.append(probe);
  const tries = sizes.map((size) => {
    probe.style.width = `${Math.ceil(from.width / size) + 1}px`;
    return { size, width: from.width / size, height: from.height / size, off: Math.abs(probe.offsetHeight * size - from.height) };
  });
  probe.remove();
  const best = tries.reduce((a, b) => (b.off < a.off ? b : a));
  return { ...best, there: best.off < 14 };
}
