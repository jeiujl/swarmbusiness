import { summarize } from "@/lib/sim/summary";
import type { PhotoId } from "@/lib/sim/types";
import type { Scene } from "./scene";

export const PHOTO_NAME: Record<PhotoId, string> = { receipt: "Photo of the receipt", doorstep: "Photo of the package at the door" };

/** The finished poster in words, for anyone who can't see it. */
export function describeScene(scene: Scene): string {
  const messages = scene.items.flatMap(({ from, body }) => {
    const who = from === "me" ? "You" : "TextPilot";
    switch (body.kind) {
      case "text":
        return [`${who}: ${body.text}`];
      case "photo":
        return [`${who}: ${PHOTO_NAME[body.photo]}`];
      case "card": {
        const { label, title, lines, status } = summarize(body.states[body.states.length - 1].card, scene.now);
        return [`${label}: ${[title, lines[0], status].filter(Boolean).join(". ")}`];
      }
      case "note":
        return [];
    }
  });
  const line = [scene.head.at(-1)?.text, scene.tail.text].filter(Boolean).join(" ");
  return [scene.sample ? "Sample conversation." : "", line, ...messages.map((m) => (/[.!?]$/.test(m) ? m : `${m}.`))].filter(Boolean).join(" ");
}
