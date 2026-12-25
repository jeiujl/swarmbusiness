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

/**
 * The text that was tapped is the one in the air, so its place stays empty until
 * this one has left. Answers with the colour it had under the finger.
 */
function vacate(from: Origin) {
  const a = middle(from);
  // It is still springing back from being pressed, but only its middle holds still.
  const source = [...document.querySelectorAll('.bubble[data-tone="tint"]')].find((el) => {
    const b = middle(el.getBoundingClientRect());
    return Math.hypot(a.x - b.x, a.y - b.y) < 4;
  });
  if (!source) return null;
  const colour = getComputedStyle(source).backgroundColor;
  source.animate([{ opacity: 0 }, { opacity: 0, offset: 0.62 }, { opacity: 1 }], { duration: 760, easing: "ease-out" });
  return colour;
}

/** The room some words take up, whatever box they are in. */
function extent(words: Element) {
  const range = document.createRange();
  range.selectNodeContents(words);
  return range.getBoundingClientRect();
}

function sheet(className: string, tone: Look | "blue") {
  const el = layer(`bubble ${className}`);
  el.dataset.tone = tone;
  el.dataset.tail = "false";
  return el;
}

/** Fly a text into its bubble. Returns a way to finish early. */
export function flyText(stage: Stage, bubble: HTMLElement, from: Origin, look: Look, landed: () => void) {
  const to = bubble.getBoundingClientRect();
  const height = bubble.offsetHeight;
  const scale = to.height / height;
  // Not rounded: half a point less and the last word drops to a line of its own.
  const width = to.width / scale;
  /** An emoji on its own has no bubble. It grows to full size on the way. */
  const bare = !bubble.classList.contains("bubble");

  const body = layer("phone-flight");
  const shadow = layer("phone-flight-shadow");
  const paper = sheet("phone-flight-paper", look);
  const blue = bubble.cloneNode(true) as HTMLElement;
  blue.style.cssText += ";position:absolute;inset:0;max-width:none;clip-path:none;visibility:visible";
  // The words lie on top of both colours, so they stay readable while one turns into the other.
  const ink = sheet("phone-flight-words", look);
  const words = document.createElement("span");
  words.className = "phone-text";
  words.textContent = bubble.textContent;
  ink.append(words);
  const white = sheet("phone-flight-words", "blue");
  if (!bare) white.append(...blue.childNodes);
  body.append(shadow, paper, blue, ink, white);
  const tint = look === "tint" && vacate(from);
  if (tint) paper.style.setProperty("--bubble-tint", tint);

  const set = bare ? { size: scale / 3, width, height, there: true } : settingOf(ink, from, look === "draft" ? [scale] : [1, scale]);
  // Words don't rewrap in the air. Each copy keeps the lines it has on the ground.
  const said = white.firstElementChild as HTMLElement | null;
  if (said) said.style.width = `${width - BUBBLE.padX * 2 + 0.05}px`;
  words.style.width = `${Math.ceil(set.width - BUBBLE.padX * 2) + 1}px`;
  // Tapped on something shorter than the text it stands for: it grows out of the spot instead.
  const start = set.there ? set : { size: scale * 0.5, width, height };

  const a = middle(from);
  const b = middle(to);
  const distance = Math.hypot(b.x - a.x, b.y - a.y);
  const far = ramp(distance, 60, 420);
  const lean = clamp((b.x - a.x) / 170, -4.5, 4.5) * far;
  const rise = far * clamp(distance * 0.13, 0, 76);
  // White reads on the dark tint from the start. On a light one it only does once the blue has nearly arrived.
  const [turn, turned] = document.documentElement.dataset.theme === "dark" ? [0, 0.05] : look === "tint" ? [0.12, 0.16] : [0.08, 0.12];
  let stretch = 0;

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
      const plain = bare || !set.there;
      blue.style.opacity = String(plain ? 1 : look === "tint" ? ramp(age, 0.02, 0.17) : ramp(age, 0, 0.11));
      paper.style.opacity = plain ? "0" : "1";
      const over = plain ? 1 : ramp(age, turn, turned);
      white.style.opacity = String(over);
      // Held until the white covers it, or the words would thin out in between.
      ink.style.opacity = over < 1 ? "1" : "0";
      if (said && look === "tint" && !plain) {
        // Unsent texts are set a little heavier, and so wider. Stretched to match, one covers the other letter for letter.
        if (!stretch) {
          const [before, after] = [extent(words), extent(said)];
          stretch = Math.abs(before.height - after.height) < 4 ? before.width / after.width : 1;
        }
        said.style.transform = `scaleX(${mix(stretch, 1, ramp(age, turned, turned + 0.25)).toFixed(4)})`;
      }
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
