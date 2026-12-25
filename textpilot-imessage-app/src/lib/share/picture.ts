import { FORMATS } from "./layout";
import { markupPen, writable, type Words } from "./markup";
import type { Opened } from "./opened";
import { PALETTE } from "./palette";
import type { Pen } from "./pen";
import { fitOf, pickAcross } from "./pick";
import { paint, posterFor } from "./render";
import { sceneOf, type Scene } from "./scene";
import type { Pick, Story } from "./story";

/*
 * The picture that goes with a link when it's pasted somewhere: the same poster
 * as the still, made on the server.
 */

export type Picture = { svg: string; words: Words[]; ground: string };

/** The same story without photos, and without the messages that need letters the server's fonts don't have. */
function legible(story: Story): Story {
  const lost = new Set<string>();
  const clean = <T>(value: T, id: string): T =>
    JSON.parse(JSON.stringify(value), (_, v: unknown) => {
      if (typeof v !== "string") return v;
      const text = writable(v);
      if (text === null) lost.add(id);
      return text ?? "";
    }) as T;
  const messages = story.messages.map(({ message, exchange }) => ({ message: clean(message, message.id), exchange }));
  const turns = story.turns.map((turn) => ({
    ...turn,
    happenings: turn.happenings.map((h) => (h.do === "react" ? h : clean(h, h.do === "add" ? h.message.id : h.id))),
  }));
  return { ...story, turns, messages: messages.filter((m) => !lost.has(m.message.id) && m.message.kind !== "photo") };
}

/** The conversation as a poster, or null when nothing they said can be drawn, because replies on their own make no sense. */
function told(shared: Opened, link: string, pen: Pen): Scene | null {
  const story = legible(shared.story);
  if (!story.messages.some(({ message }) => message.from === "me")) return null;
  // Without letters for the outcome, the count can still stand on its own.
  const line = writable(shared.line) ?? shared.line.split(/(?<=\.) /)[0];
  const make = (pick: Pick) => sceneOf(story, pick, { line, link });
  const fits = (pick: Pick) => fitOf(posterFor(pen, make(pick), "link"));
  const scene = make(pickAcross(story, story.exchanges, fits));
  return scene.items.length && posterFor(pen, scene, "link") ? scene : null;
}

/** For a link that can't be read, and for words these fonts don't have: nothing but the dots, about to say something. */
const waiting = (link: string): Scene => ({
  items: [{ id: "dots", from: "pilot", dots: 2, at: 9, body: { kind: "text", text: "" } }],
  now: 0,
  head: [{ at: 0, text: "A conversation with TextPilot." }],
  tail: { at: 0, text: "" },
  rest: 8,
  length: 8,
  link,
  sample: false,
});

/** `site` is where the link on the picture leads. */
export function pictureOf(shared: Opened | null, site: string): Picture {
  const link = shared?.code ? `${site}/r/${shared.code}` : site;
  const pen = markupPen();
  const scene = shared && told(shared, link, pen);
  const dots = waiting(link);
  const poster = posterFor(pen, scene ?? dots, "link")!;
  const colors = PALETTE[shared?.theme ?? "light"];
  if (scene) paint(pen, colors, scene, poster, scene.length);
  // With the space to themselves, they fill it.
  else paint(pen, colors, dots, { ...poster, thread: { ...poster.thread, x: 716, y: 196, scale: 5.6 } }, dots.length);
  return { svg: pen.svg(FORMATS.link.w, FORMATS.link.h), words: pen.words, ground: colors.ground };
}
