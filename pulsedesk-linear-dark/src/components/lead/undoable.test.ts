import { describe, expect, it } from "vitest";
import { buildWorkspace } from "@/lib/data";
import type { StageKey, Workspace } from "@/lib/types";
import { takeBack } from "./undoable";

const NOW = new Date(2026, 0, 7, 11, 0).getTime();
const start = buildWorkspace("roofing", NOW);
const id = start.board.qualified[1] ?? start.board.qualified[0];

function move(workspace: Workspace, to: StageKey, index: number, eventId: string): Workspace {
  const from = workspace.leads[id].stage;
  const board = { ...workspace.board, [from]: workspace.board[from].filter((x) => x !== id) };
  board[to] = board[to].toSpliced(index, 0, id);
  return {
    ...workspace,
    board,
    leads: { ...workspace.leads, [id]: { ...workspace.leads[id], stage: to, lastActivityAt: NOW } },
    events: {
      ...workspace.events,
      [id]: [
        ...workspace.events[id],
        { id: eventId, kind: "stage", at: NOW, from, to, by: "human" },
      ],
    },
  };
}

function note(workspace: Workspace, body: string): Workspace {
  return {
    ...workspace,
    leads: { ...workspace.leads, [id]: { ...workspace.leads[id], lastActivityAt: NOW + 1 } },
    events: {
      ...workspace.events,
      [id]: [
        ...workspace.events[id],
        { id: "note", kind: "note", at: NOW + 1, author: "You", body },
      ],
    },
  };
}

describe("takeBack", () => {
  it("puts a moved card back in its exact place and leaves no trace", () => {
    const moved = move(start, "booked", 0, "a");
    expect(takeBack(moved, id, start, moved)).toEqual(start);
  });

  it("puts a card back after moving within its column", () => {
    const column = start.board.qualified;
    const moved = {
      ...start,
      board: { ...start.board, qualified: [...column.filter((x) => x !== id), id] },
    };
    expect(takeBack(moved, id, start, moved).board).toEqual(start.board);
  });

  it("walks back several moves, newest first", () => {
    const once = move(start, "booked", 0, "a");
    const twice = move(once, "won", 0, "b");
    const back = takeBack(twice, id, once, twice);
    expect(back).toEqual(once);
    expect(takeBack(back, id, start, once)).toEqual(start);
  });

  it("keeps what happened after the change", () => {
    const moved = move(start, "booked", 0, "a");
    const noted = note(moved, "Rang back");
    const back = takeBack(noted, id, start, moved);
    expect(back.board).toEqual(start.board);
    expect(back.leads[id].stage).toBe("qualified");
    expect(back.leads[id].lastActivityAt).toBe(NOW + 1);
    expect(back.events[id].at(-1)).toMatchObject({ kind: "note", body: "Rang back" });
    expect(back.events[id].some((event) => event.id === "a")).toBe(false);
  });

  it("leaves the card alone when it has moved on since", () => {
    const once = move(start, "booked", 0, "a");
    const twice = move(once, "won", 0, "b");
    const back = takeBack(twice, id, start, once);
    expect(back.leads[id].stage).toBe("won");
    expect(back.board.won[0]).toBe(id);
  });

  it("takes a booking off the calendar", () => {
    const visit = { ...start.appointments[0], id: "new-visit", leadId: id };
    const booked = { ...start, appointments: [...start.appointments, visit] };
    expect(takeBack(booked, id, start, booked).appointments).toEqual(start.appointments);
  });

  it("puts a visit back at its old time, unless it moved again since", () => {
    const [visit] = start.appointments;
    const at = (startAt: number): Workspace => ({
      ...start,
      appointments: start.appointments.map((other) =>
        other.id === visit.id ? { ...visit, startAt } : other,
      ),
    });
    const moved = at(NOW);
    expect(takeBack(moved, id, start, moved).appointments).toEqual(start.appointments);
    const movedAgain = at(NOW + 1);
    expect(takeBack(movedAgain, id, start, moved).appointments).toEqual(movedAgain.appointments);
  });

  it("puts someone who was marked as not a lead back on the board", () => {
    const off: Workspace = {
      ...start,
      leads: { ...start.leads, [id]: { ...start.leads[id], kind: "other" } },
      board: { ...start.board, qualified: start.board.qualified.filter((x) => x !== id) },
    };
    expect(takeBack(off, id, start, off)).toEqual(start);
  });

  it("does nothing for a contact who is gone", () => {
    const leads = { ...start.leads };
    delete leads[id];
    const without = { ...start, leads };
    expect(takeBack(without, id, start, start)).toBe(without);
  });
});
