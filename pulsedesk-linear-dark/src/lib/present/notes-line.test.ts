import { afterEach, describe, expect, it, vi } from "vitest";
import { type NotesMessage, type PitchSnapshot, openNotesLine, readMessage } from "./notes-line";

const snapshot: PitchSnapshot = {
  presenting: true,
  trackId: "cold-call",
  verticalId: "medspa",
  prospect: {
    business: "Glow Room",
    contact: "",
    city: "",
    callerName: "Sam",
    callerCompany: "",
  },
  phase: "running",
  beatIndex: 1,
  positionMs: 12_345,
  isMoving: true,
  hold: null,
  run: { running: true, endsAtMs: 6_500 },
};

const MESSAGES: NotesMessage[] = [
  { kind: "pitch", host: "a1", snapshot },
  { kind: "hello", host: null },
  { kind: "hello", host: "a1" },
  { kind: "command", host: "a1", command: "play-pause" },
  { kind: "bye", host: "a1", from: "notes" },
  { kind: "go-to", host: "a1", beatIndex: 3 },
];

afterEach(() => vi.unstubAllGlobals());

describe("reading a message", () => {
  it.each(MESSAGES.map((message) => [message.kind, message] as const))(
    "understands %s",
    (_, message) => {
      expect(readMessage(structuredClone(message))).toEqual(message);
    },
  );

  it.each([
    null,
    undefined,
    "hello",
    42,
    [],
    {},
    { kind: "hello" },
    { kind: "hello", host: 7 },
    { kind: "command", host: "a1", command: "format-disk" },
    { kind: "command", host: "a1", command: "constructor" },
    { kind: "command", command: "next" },
    { kind: "bye", host: "a1", from: "elsewhere" },
    { kind: "go-to", host: "a1", beatIndex: "3" },
    { kind: "pitch", host: "a1" },
    { kind: "pitch", host: "a1", snapshot: { ...snapshot, verticalId: "dentistry" } },
    { kind: "pitch", host: "a1", snapshot: { ...snapshot, trackId: "radio" } },
    { kind: "pitch", host: "a1", snapshot: { ...snapshot, positionMs: "12" } },
    { kind: "pitch", host: "a1", snapshot: { ...snapshot, phase: "napping" } },
    { kind: "pitch", host: "a1", snapshot: { ...snapshot, beatIndex: 5 } },
    { kind: "pitch", host: "a1", snapshot: { ...snapshot, beatIndex: -1 } },
    { kind: "pitch", host: "a1", snapshot: { ...snapshot, beatIndex: 1.5 } },
    { kind: "pitch", host: "a1", snapshot: { ...snapshot, prospect: { business: "Glow Room" } } },
    { kind: "pitch", host: "a1", snapshot: { ...snapshot, run: { running: true } } },
    { kind: "pitch", host: "a1", snapshot: { ...snapshot, isMoving: undefined } },
  ])("ignores %j", (value) => {
    expect(readMessage(value)).toBeNull();
  });
});

describe("between two windows", () => {
  it("carries messages to the other window, and not back to the sender", async () => {
    const here = vi.fn();
    const there = vi.fn();
    const main = openNotesLine(here);
    const notes = openNotesLine(there);
    main.send(MESSAGES[0]);
    await vi.waitFor(() => expect(there).toHaveBeenCalledWith(MESSAGES[0]));
    notes.send(MESSAGES[3]);
    await vi.waitFor(() => expect(here).toHaveBeenCalledWith(MESSAGES[3]));
    expect(here).toHaveBeenCalledTimes(1);
    expect(there).toHaveBeenCalledTimes(1);
    main.close();
    notes.close();
  });

  it("falls back to storage events when there is no BroadcastChannel", () => {
    const target = new EventTarget();
    const written: string[] = [];
    vi.stubGlobal("BroadcastChannel", undefined);
    vi.stubGlobal("window", target);
    vi.stubGlobal("localStorage", {
      setItem: (_: string, value: string) => written.push(value),
      removeItem: () => {},
    });
    const received = vi.fn();
    const line = openNotesLine(received);
    line.send(MESSAGES[3]);

    // Browsers raise this event in every other window.
    const arrive = (key: string, newValue: string | null) =>
      target.dispatchEvent(Object.assign(new Event("storage"), { key, newValue }));
    arrive("pulsedesk-notes", written[0]);
    arrive("pulsedesk-notes", null);
    arrive("pulsedesk-notes", "{broken");
    arrive("pulsedesk", written[0]);
    expect(received.mock.calls).toEqual([[MESSAGES[3]]]);

    line.close();
    arrive("pulsedesk-notes", written[0]);
    expect(received).toHaveBeenCalledTimes(1);
  });

  it("stays quiet when storage is switched off", () => {
    vi.stubGlobal("BroadcastChannel", undefined);
    vi.stubGlobal("window", new EventTarget());
    vi.stubGlobal("localStorage", {
      setItem: () => {
        throw new DOMException("Denied", "SecurityError");
      },
    });
    expect(() => openNotesLine(() => {}).send(MESSAGES[1])).not.toThrow();
  });
});
