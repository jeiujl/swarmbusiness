import { FORMATS, type Format } from "./layout";
import type { Look } from "./player";
import { fontsReady, render } from "./render";

/*
 * Turns the poster into a video file, in the browser. Frames are drawn by the
 * same renderer as the preview and handed to the device's own encoder. This file
 * and the library it uses only load when someone asks for a clip.
 */

export type Clip = { blob: Blob; ext: "mp4" | "webm" };

/** Thrown when the browser has no way to encode video. */
export class CantEncode extends Error {}

const FPS = 30;
/** Bits per second. Flat colour and large type need far less than footage does. */
const BITRATE: Record<Format, number> = { story: 5_000_000, square: 3_600_000, link: 3_000_000 };

const WAYS = [
  { ext: "mp4", codec: "avc" },
  { ext: "webm", codec: "vp9" },
  { ext: "webm", codec: "vp8" },
] as const;

/** Lets taps, scrolling and the preview through. Unlike a timer, it isn't slowed down in a background tab. */
function breathe(): Promise<void> {
  return new Promise((done) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      done();
    };
    port2.postMessage(null);
  });
}

type Options = { onProgress: (share: number) => void; signal: AbortSignal };

/** Encodes the whole scene. Rejects with the signal's reason when cancelled. */
export async function makeClip({ scene, format, theme }: Look, { onProgress, signal }: Options): Promise<Clip> {
  const bunny = await import("mediabunny");
  await fontsReady();
  signal.throwIfAborted();
  const { w, h } = FORMATS[format];
  const quality = new bunny.Quality({ bitrate: BITRATE[format], bitrateMode: "variable" });

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { alpha: false })!;
  const frames = Math.round(scene.length * FPS);

  let failure: unknown;
  for (const { ext, codec } of WAYS) {
    if (!(await bunny.canEncodeVideo(codec, { width: w, height: h, quality, frameRate: FPS }))) continue;
    const target = new bunny.BufferTarget();
    const output = new bunny.Output({ format: ext === "mp4" ? new bunny.Mp4OutputFormat({ fastStart: "in-memory" }) : new bunny.WebMOutputFormat(), target });
    try {
      const source = new bunny.CanvasSource(canvas, { codec, quality, keyFrameInterval: 2 });
      output.addVideoTrack(source, { frameRate: FPS });
      await output.start();
      let slice = performance.now();
      for (let i = 0; i < frames; i++) {
        signal.throwIfAborted();
        render(ctx, { scene, format, theme, time: i / FPS });
        // Waits here whenever the encoder falls behind.
        await source.add(i / FPS, 1 / FPS);
        onProgress((i + 1) / frames);
        if (performance.now() - slice > 10) {
          await breathe();
          slice = performance.now();
        }
      }
      source.close();
      await output.finalize();
      signal.throwIfAborted();
      if (!target.buffer) throw new Error("The encoder returned nothing");
      return { blob: new Blob([target.buffer], { type: `video/${ext}` }), ext };
    } catch (error) {
      if (output.state !== "finalized") await output.cancel().catch(() => undefined);
      signal.throwIfAborted();
      // A codec can be listed and still fail on the day, so try the next one.
      failure = error;
    }
  }
  throw new CantEncode("No usable video encoder", { cause: failure });
}
