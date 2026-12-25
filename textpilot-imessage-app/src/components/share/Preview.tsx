"use client";

import { ArrowCounterClockwise, Pause, Play } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { describeScene } from "@/lib/share/alt";
import { clamp } from "@/lib/share/ease";
import { Player, type Look, type Playback } from "@/lib/share/player";
import { useStudio } from "./studio";

const isCalm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Nothing starts by itself for people who asked for less motion, or on a page opened with ?auto=0. */
const playsByItself = () => !isCalm() && new URLSearchParams(location.search).get("auto") !== "0";

const FACE = {
  playing: { label: "Pause", Icon: Pause },
  paused: { label: "Play", Icon: Play },
  ended: { label: "Play again", Icon: ArrowCounterClockwise },
} as const;

/** Presses of an arrow key from one end of the clip to the other. */
const STEPS = 40;
/** Half the knob, so the first and last moments are where the knob stops. */
const KNOB = 7;

const clockTime = (seconds: number) => `0:${String(Math.round(seconds)).padStart(2, "0")}`;

/** The poster itself, playing, with something to stop it, replay it and drag through it. */
export function Preview() {
  const look = useStudio((s) => s.now?.look);
  const making = useStudio((s) => s.making);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const slider = useRef<HTMLInputElement>(null);
  const player = useRef<Player | null>(null);
  const shown = useRef<Look | null>(null);
  /** It plays once by itself when it's first properly on screen, and once more when it's first the visitor's own. */
  const opening = useRef<{ inView: boolean; played?: "sample" | "own" }>({ inView: false });
  const drag = useRef({ on: false, wasPlaying: false });
  const time = useRef(0);
  const [playback, setPlayback] = useState<Playback>("ended");
  const length = look?.scene.length ?? 1;
  const busy = !look || making !== null;

  /** The slider only learns the time when someone is about to use it. Moving it every frame would have a screen reader read out the seconds. */
  function sync() {
    const input = slider.current;
    if (!input || !shown.current) return;
    input.value = String(time.current);
    input.setAttribute("aria-valuetext", `${Math.round(time.current)} of ${Math.round(shown.current.scene.length)} seconds`);
  }

  function open() {
    const { inView, played } = opening.current;
    if (!inView || !shown.current) return;
    const whose = shown.current.scene.sample ? "sample" : "own";
    if (played === whose || played === "own") return;
    opening.current.played = whose;
    if (playsByItself()) player.current?.play();
  }

  useEffect(() => {
    const box = stage.current!;
    const picture = canvas.current!;
    const it = new Player(picture, {
      onTime(now, whole) {
        time.current = now;
        box.style.setProperty("--share-at", String(whole ? now / whole : 0));
      },
      onPlayback: setPlayback,
    });
    player.current = it;
    const size = new ResizeObserver(() => it.resize(picture.clientWidth, picture.clientHeight, Math.min(3, devicePixelRatio || 1)));
    size.observe(picture);
    const sight = new IntersectionObserver(
      ([entry]) => {
        it.see(entry.isIntersecting);
        opening.current.inView = entry.intersectionRatio >= 0.6;
        open();
      },
      { threshold: [0, 0.6] },
    );
    sight.observe(picture);
    return () => {
      size.disconnect();
      sight.disconnect();
      it.destroy();
      player.current = null;
      shown.current = null;
    };
  }, []);

  useEffect(() => {
    if (!look || !player.current) return;
    const last = shown.current;
    shown.current = look;
    // A new shape or colour carries on from the same moment. New content is shown finished.
    const keepTime = !!last && (last.format !== look.format || last.theme !== look.theme);
    player.current.show(look, { keepTime, calm: isCalm() });
    open();
    sync();
  }, [look]);

  // While a clip is being made, the preview runs along with the encoder.
  useEffect(() => {
    if (!shown.current || !player.current) return;
    if (making === null) player.current.rest();
    else if (!isCalm()) player.current.seek(making * shown.current.scene.length);
  }, [making]);

  const { label, Icon } = FACE[playback];
  const flip = () => (playback === "playing" ? player.current?.pause() : player.current?.play());

  function seek(e: PointerEvent<HTMLDivElement>) {
    const { left, width } = e.currentTarget.getBoundingClientRect();
    player.current?.seek(clamp((e.clientX - left - KNOB) / (width - 2 * KNOB)) * length);
  }

  function grab(e: PointerEvent<HTMLDivElement>) {
    if (busy || e.button > 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { on: true, wasPlaying: playback === "playing" };
    seek(e);
  }

  function release() {
    if (!drag.current.on) return;
    if (drag.current.wasPlaying && time.current < length) player.current?.play();
    drag.current = { on: false, wasPlaying: false };
    sync();
  }

  return (
    <div ref={stage} className="share-stage" data-format={look?.format}>
      <canvas ref={canvas} className="share-canvas" role="img" aria-label={look ? describeScene(look.scene) : "Preview"} data-testid="share-preview" />
      {/* The same as the button below, for people who tap the picture. */}
      <button type="button" className="share-tap" tabIndex={-1} aria-hidden="true" onClick={flip} disabled={busy} />
      <div className="share-transport">
        <button type="button" className="share-play" onClick={flip} aria-label={label} disabled={busy}>
          <Icon weight="fill" size={18} aria-hidden="true" />
        </button>
        {/* Dragging is handled here because phones only let you drag a slider by its knob, and the real one is hidden. */}
        <div
          className="share-scrub"
          onPointerDown={grab}
          onPointerMove={(e) => drag.current.on && seek(e)}
          onPointerUp={release}
          onPointerCancel={release}
        >
          <span className="share-scrub-track" />
          <span className="share-scrub-knob" />
          <input
            ref={slider}
            type="range"
            min={0}
            max={length}
            step={length / STEPS}
            defaultValue={0}
            aria-label="Position in the clip"
            disabled={busy}
            onFocus={sync}
            onKeyDown={sync}
            onInput={(e) => {
              player.current?.seek(Number(e.currentTarget.value));
              sync();
            }}
          />
        </div>
        <span className="share-length">{look ? clockTime(length) : ""}</span>
      </div>
    </div>
  );
}
