import { PLANS } from "@/content/pricing";
import { BUBBLE, bubblePath } from "@/lib/bubble";
import type { LinkCard } from "@/lib/sim/types";
import { pilotMark } from "./mark";
import type { PosterTheme } from "./palette";
import { box, dot, down } from "./pen";
import { panorama, put, type Sheet } from "./sheet";

/*
 * Pictures for links to this site. Everything in them is made from the one shape
 * the product has, a message, as in the thread (cards/LinkArt.tsx).
 */

const W = 280;
const H = 130;

const LOOK: Record<PosterTheme, { air: [string, string]; quiet: string; ink: string; shackle: string }> = {
  light: { air: ["#dcebfb", "#eef5fd"], quiet: "#ffffff", ink: "#1d1d1f", shackle: "#8fa3b8" },
  dark: { air: ["#1f3046", "#27374b"], quiet: "#55606f", ink: "#ffffff", shackle: "#7d8ea3" },
};

export const linkArt = (s: Sheet, art: LinkCard["art"]) =>
  panorama(s, W, H, 68, () => {
    const { pen, colors } = s;
    const look = LOOK[colors.theme];
    const sent = (y: number, h: number) => down(colors.blueTop, colors.blueBottom, y, y + h);
    pen.fill(box(0, 0, W, H), down(look.air[0], look.air[1], 0, H));

    if (art === "contact") return pen.at({ x: W / 2 - 42, y: H / 2 - 42 }, () => pilotMark(pen, 84));

    if (art === "pricing") {
      // What each plan costs a month, said in three sizes.
      PLANS.forEach((plan, i) => {
        const [x, h, last] = [28 + i * 78, 40 + i * 14, i === PLANS.length - 1];
        const y = 98 - h;
        pen.fill(bubblePath(x, y, 68, h, { side: last ? "right" : "left" }), last ? sent(y, h) : look.quiet);
        put(s, `$${plan.monthly}`, x + 34, y, h, { face: "semibold", size: 20, track: -0.6 }, last ? "#ffffff" : look.ink, "middle");
      });
      return;
    }

    if (art === "privacy") {
      // A message with a lock on it, and you have the key.
      pen.stroke("M120 60V46a20 20 0 0 1 40 0v14", look.shackle, 9);
      pen.fill(bubblePath(98, 52, 84, 54), sent(52, 54));
      pen.fill(dot(140, 75, 6.5), "#ffffff");
      pen.stroke("M140 76v13", "#ffffff", 5);
      return;
    }

    // A queue, and one of them is yours.
    for (const i of [0, 1, 2]) pen.at({ alpha: 0.45 + i * 0.27 }, () => pen.fill(bubblePath(26 + i * 56, 50, 44, 32, { side: "left", scale: 14 / BUBBLE.radius }), look.quiet));
    pen.fill(bubblePath(198, 42, 58, 42), sent(42, 42));
    pen.stroke("M227 54v18M218 63h18", "#ffffff", 4);
  });
