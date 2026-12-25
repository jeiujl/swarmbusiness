import { addSeconds } from "../time";
import type {
  LocalIso,
  SimEvent,
  SimEventKind,
  ThreadMessage,
  TrackStage,
  WorkOrder,
} from "../types";
import { FASTEST_PACE, LONGEST_RUN_MS, readingMs, typingMs } from "./pacing";

interface Entry {
  /** The lamp to light. Ignored when it is lit already. */
  lights?: TrackStage;
  message?: ThreadMessage;
  fills?: Partial<WorkOrder>;
  summary: string;
}

type Extras = Pick<ThreadMessage, "keywords" | "photo">;

/**
 * Writes events down while two clocks run side by side: the caller's, in seconds from the missed
 * call, and the playback, in milliseconds from pressing the button.
 */
export class Timeline {
  readonly events: SimEvent[] = [];
  /** Every message so far, system lines included. */
  readonly thread: ThreadMessage[] = [];

  private readonly lit = new Set<TrackStage>();
  private offsetSec: number;
  private playMs = 0;
  /** Playback time by which the last text has been read. */
  private readBy = 0;
  /** When RingBack last started waiting for an answer. Null while it is RingBack's turn. */
  private waitingSince: number | null = null;

  constructor(
    private readonly callId: string,
    private readonly missedAt: LocalIso,
    ringSec: number,
  ) {
    this.offsetSec = -ringSec;
  }

  /** The caller's clock. */
  get now(): LocalIso {
    return addSeconds(this.missedAt, this.offsetSec);
  }

  /** Seconds since RingBack said something the caller has not answered. */
  get unansweredSec(): number {
    return this.waitingSince === null ? 0 : this.offsetSec - this.waitingSince;
  }

  /** RingBack spoke last. */
  get awaitingReply(): boolean {
    return this.waitingSince !== null;
  }

  wait(seconds: number, playMs: number): void {
    this.offsetSec += seconds;
    this.playMs += playMs;
  }

  add(kind: SimEventKind, { lights, message, fills = {}, summary }: Entry): void {
    const lamp = lights !== undefined && !this.lit.has(lights) ? lights : null;
    if (lamp) this.lit.add(lamp);
    if (message) this.thread.push(message);
    this.events.push({
      id: `${this.callId}-e${this.events.length + 1}`,
      kind,
      offsetSec: this.offsetSec,
      at: this.now,
      playAtMs: Math.round(this.playMs),
      lights: lamp,
      message: message ?? null,
      fills,
      summary,
    });
  }

  message(from: ThreadMessage["from"], text: string, extras: Extras = {}): ThreadMessage {
    return {
      id: `${this.callId}-m${this.thread.length + 1}`,
      from,
      text,
      at: this.now,
      ...(extras.keywords?.length ? { keywords: extras.keywords } : {}),
      ...(extras.photo ? { photo: extras.photo } : {}),
    };
  }

  /** Leaves time to read the last text, then for the dots, before one that lands `seconds` later. */
  waitForText(text: string, seconds: number): void {
    this.wait(seconds, Math.max(0, this.readBy - this.playMs) + typingMs(text));
  }

  text(
    from: "ringback" | "caller",
    text: string,
    { keywords, photo, ...entry }: Omit<Entry, "message"> & Extras,
  ): void {
    this.add("message", { ...entry, message: this.message(from, text, { keywords, photo }) });
    this.readBy = this.playMs + readingMs(photo ? `${text} ${photo}` : text);
    if (from === "caller") this.waitingSince = null;
    else this.waitingSince ??= this.offsetSec;
  }

  /**
   * Speeds a long conversation up so the run still fits into a sales call. The ringing and the wait
   * for the first text keep their timing: those seconds are the pitch.
   */
  fit(): void {
    const start = this.events.find((event) => event.lights === "texted")?.playAtMs ?? 0;
    const end = this.events.at(-1)?.playAtMs ?? 0;
    const scale = (LONGEST_RUN_MS - start) / Math.max(1, end - start);
    if (scale >= 1) return;
    const pace = Math.max(FASTEST_PACE, scale);
    for (const event of this.events) {
      if (event.playAtMs > start) {
        event.playAtMs = Math.round(start + (event.playAtMs - start) * pace);
      }
    }
  }
}
