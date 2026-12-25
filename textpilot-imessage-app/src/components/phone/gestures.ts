import type { Stage } from "./stage";

/** Far enough that a finger meant to move. */
const SLOP = 8;
const HOLD = 420;
/** How far the sent side can be pulled over to read the times. */
const PEEK = 66;

/** Past its end, a pull gives less and less. */
const stretch = (points: number) => (points <= PEEK ? points : PEEK + (points - PEEK) * 0.16);

const messageAt = (target: EventTarget | null) =>
  target instanceof Element && !target.closest("button, a, input")
    ? (target.closest<HTMLElement>("[data-shape]")?.closest<HTMLElement>("[data-message-id]") ?? null)
    : null;

/** Letting go of a message that has lifted off isn't a tap on whatever is under the finger by then. */
function ignoreLettingGo() {
  const stop = (e: Event) => {
    e.stopPropagation();
    e.preventDefault();
  };
  const done = () => {
    window.removeEventListener("click", stop, true);
    window.removeEventListener("pointerdown", done, true);
  };
  window.addEventListener("click", stop, true);
  window.addEventListener("pointerdown", done, true);
}

/**
 * Hold a message to react to it, or drag the thread left to see when each one
 * was sent. The browser keeps vertical scrolling to itself.
 */
export function listenForGestures(scroller: HTMLElement, stage: Stage, onHold: (id: string) => void) {
  let at: { x: number; y: number; id: number } | null = null;
  let pulling = false;
  let timer = 0;
  let pressed: HTMLElement | null = null;

  const letGo = () => {
    clearTimeout(timer);
    pressed?.removeAttribute("data-pressed");
    pressed = null;
  };
  const end = () => {
    letGo();
    if (pulling) stage.setPeek(0, false);
    at = null;
    pulling = false;
  };

  const down = (e: PointerEvent) => {
    if (e.button !== 0 || !e.isPrimary) return;
    at = { x: e.clientX, y: e.clientY, id: e.pointerId };
    const row = messageAt(e.target);
    if (!row || e.pointerType === "mouse") return;
    pressed = row;
    row.dataset.pressed = "";
    timer = window.setTimeout(() => {
      letGo();
      at = null;
      ignoreLettingGo();
      navigator.vibrate?.(8);
      onHold(row.dataset.messageId!);
    }, HOLD);
  };
  const move = (e: PointerEvent) => {
    if (!at || e.pointerId !== at.id) return;
    const dx = e.clientX - at.x;
    const dy = e.clientY - at.y;
    if (!pulling) {
      if (Math.hypot(dx, dy) < SLOP) return;
      letGo();
      if (dx > 0 || Math.abs(dx) < Math.abs(dy) * 1.2) {
        at = null;
        return;
      }
      pulling = true;
      scroller.setPointerCapture(at.id);
    }
    stage.setPeek(stretch(Math.max(0, -dx - SLOP) / stage.scale), true);
  };
  const twice = (e: MouseEvent) => {
    const row = messageAt(e.target);
    if (row) onHold(row.dataset.messageId!);
  };
  const menu = (e: MouseEvent) => {
    const row = messageAt(e.target);
    if (!row) return;
    e.preventDefault();
    end();
    onHold(row.dataset.messageId!);
  };

  scroller.addEventListener("pointerdown", down);
  scroller.addEventListener("pointermove", move);
  scroller.addEventListener("pointerup", end);
  scroller.addEventListener("pointercancel", end);
  scroller.addEventListener("scroll", letGo, { passive: true });
  scroller.addEventListener("dblclick", twice);
  scroller.addEventListener("contextmenu", menu);
  return () => {
    end();
    scroller.removeEventListener("pointerdown", down);
    scroller.removeEventListener("pointermove", move);
    scroller.removeEventListener("pointerup", end);
    scroller.removeEventListener("pointercancel", end);
    scroller.removeEventListener("scroll", letGo);
    scroller.removeEventListener("dblclick", twice);
    scroller.removeEventListener("contextmenu", menu);
  };
}
