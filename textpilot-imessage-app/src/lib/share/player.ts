import { lerp, springAt } from "./ease";
import { FORMATS, type Format } from "./layout";
import type { PosterTheme } from "./palette";
import { draw, ready } from "./render";
import type { Scene } from "./scene";

/*
 * Plays a poster on the studio's stage. It owns the canvas and the clock, so
 * nothing in React changes while a clip runs, and it only asks for frames while
 * something is moving and on screen.
 */

export type Look = { scene: Scene; format: Format; theme: PosterTheme };
export type Playback = "playing" | "paused" | "ended";

type Rect = { x: number; y: number; w: number; h: number };
type Watcher = { onTime: (time: number, length: number) => void; onPlayback: (state: Playback) => void };

/** CSS pixels between the poster and the edge of the stage, less on a phone. */
const inset = (width: number) => Math.min(28, width * 0.052);
const RADIUS = 14;

export class Player {
  private readonly ctx: CanvasRenderingContext2D;
  private look: Look | null = null;
  /** What was on the stage before the last change, while the two are changing places. */
  private last: { look: Look; time: number; at: number } | null = null;
  private time = 0;
  private playback: Playback = "paused";
  private visible = true;
  private frame = 0;
  private clock = 0;
  private density = 1;
  private shadow: HTMLCanvasElement | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly watcher: Watcher,
  ) {
    this.ctx = canvas.getContext("2d")!;
  }

  /** Changes what's on the stage. Starts from the finished poster unless told to carry on from where it is. */
  show(look: Look, { keepTime = false, calm = false } = {}) {
    if (this.look && !calm) this.last = { look: this.look, time: this.time, at: performance.now() };
    const resting = !keepTime || this.playback === "ended" || !this.look;
    this.look = look;
    if (resting) this.rest();
    else this.move(Math.min(this.time, look.scene.length));
    this.wake();
    // A photo may still have to be printed.
    if (look.scene.items.some((item) => item.body.kind === "photo")) void ready(look.scene).then(() => this.wake());
  }

  play() {
    if (!this.look) return;
    if (this.playback === "ended" || this.time >= this.look.scene.length) this.time = 0;
    this.set("playing");
    this.wake();
  }

  pause() {
    if (this.playback === "playing") this.set("paused");
  }

  /** Jumps to a moment and stays there. */
  seek(time: number) {
    if (!this.look) return;
    const { length } = this.look.scene;
    this.set(time >= length ? "ended" : "paused");
    this.move(Math.max(0, Math.min(time, length)));
    this.wake();
  }

  /** The finished poster. */
  rest() {
    if (!this.look) return;
    this.set("ended");
    this.move(this.look.scene.length);
    this.wake();
  }

  /** Off screen, time stands still. */
  see(visible: boolean) {
    this.visible = visible;
    if (visible) this.wake();
    else this.sleep();
  }

  resize(width: number, height: number, density: number) {
    this.density = density;
    this.canvas.width = Math.round(width * density);
    this.canvas.height = Math.round(height * density);
    this.shadow = null;
    this.paint(performance.now());
  }

  destroy() {
    this.sleep();
    this.look = this.last = null;
  }

  private set(state: Playback) {
    if (state === this.playback) return;
    this.playback = state;
    this.watcher.onPlayback(state);
  }

  private move(time: number) {
    this.time = time;
    if (this.look) this.watcher.onTime(time, this.look.scene.length);
  }

  private wake() {
    if (this.frame || !this.visible || !this.look) return;
    this.clock = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  private sleep() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  private readonly tick = (now: number) => {
    this.frame = 0;
    if (!this.look) return;
    if (this.playback === "playing") {
      // After a hiccup, carry on from where it was rather than skip ahead.
      const time = this.time + Math.min(0.1, Math.max(0, now - this.clock) / 1000);
      if (time >= this.look.scene.length) this.rest();
      else this.move(time);
    }
    this.clock = now;
    this.paint(now);
    if (this.visible && !this.frame && (this.playback === "playing" || this.last)) this.frame = requestAnimationFrame(this.tick);
  };

  /** Where a format sits: as large as the stage allows, in the middle. */
  private place(format: Format): Rect {
    const { width, height } = this.canvas;
    const { w, h } = FORMATS[format];
    const room = 2 * inset(width / this.density) * this.density;
    const scale = Math.min((width - room) / w, (height - room) / h);
    return { x: (width - w * scale) / 2, y: (height - h * scale) / 2, w: w * scale, h: h * scale };
  }

  private paint(now: number) {
    const { ctx, canvas, look, last } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!look || !canvas.width) return;
    const p = last ? springAt((now - last.at) / 1000) : 1;
    if (p > 0.999) this.last = null;
    const [a, b] = [this.place((last ?? { look }).look.format), this.place(look.format)];
    const rect: Rect = { x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p), w: lerp(a.w, b.w, p), h: lerp(a.h, b.h, p) };
    const edge = new Path2D();
    edge.roundRect(rect.x, rect.y, rect.w, rect.h, RADIUS * this.density);
    this.cast(rect);
    ctx.save();
    ctx.clip(edge);
    if (last && p < 0.999) this.fill(rect, last.look, last.time, 1);
    this.fill(rect, look, this.time, p);
    ctx.restore();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.lineWidth = this.density;
    ctx.strokeStyle = "rgb(128 128 134 / 0.28)";
    ctx.stroke(edge);
  }

  /** Draws a poster so it covers the frame, which only differs from its own shape while formats change places. */
  private fill(rect: Rect, look: Look, time: number, alpha: number) {
    const { w, h } = FORMATS[look.format];
    const scale = Math.max(rect.w / w, rect.h / h);
    this.ctx.setTransform(scale, 0, 0, scale, rect.x + (rect.w - w * scale) / 2, rect.y + (rect.h - h * scale) / 2);
    this.ctx.globalAlpha = Math.min(1, Math.max(0, alpha));
    draw(this.ctx, { ...look, time });
    this.ctx.globalAlpha = 1;
  }

  /** The poster's shadow, blurred once and stretched to fit after that. */
  private cast(rect: Rect) {
    const blur = 34;
    const size = 240;
    if (!this.shadow) {
      this.shadow = document.createElement("canvas");
      this.shadow.width = this.shadow.height = size + 2 * blur;
      const ink = this.shadow.getContext("2d")!;
      // Drawn out of view, so only its shadow lands on the canvas.
      ink.shadowColor = "rgb(0 0 0 / 0.2)";
      ink.shadowBlur = blur * 0.8;
      ink.shadowOffsetX = 1000;
      ink.fillRect(blur - 1000, blur, size, size);
    }
    const out = 20 * this.density;
    this.ctx.drawImage(this.shadow, rect.x - out, rect.y - out + 9 * this.density, rect.w + 2 * out, rect.h + 2 * out);
  }
}
