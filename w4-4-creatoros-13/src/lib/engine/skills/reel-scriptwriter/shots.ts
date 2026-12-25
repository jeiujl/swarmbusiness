import { bareName } from "../../brief";
import { pick } from "../../text";
import type { BeatRole } from "../../types";
import type { Setting } from "./setting";

/**
 * What to film. One person, one phone, things already in the room. "{it}" is
 * whatever the reel is about.
 */
const SHOTS: Record<Setting, Record<BeatRole, readonly string[]>> = {
  screen: {
    hook: ["Face to camera, laptop open beside you", "Close on your face, phone held up with {it} on it", "Over your shoulder, {it} on the screen"],
    setup: ["Screen recording of {it}, cursor on the button", "Close up of the promise on their homepage", "Laptop turned to face the camera"],
    test: ["Screen recording while it runs, real speed", "Your hands on the keyboard, screen in view", "Phone on a stack of books, you at the desk"],
    proof: ["Scroll slowly through what came out", "Point at the screen with a pen", "Screenshot with the worst part circled"],
    turn: ["Back to your face, one step closer", "Lean in, laptop shut", "Same seat, zoomed in a little"],
    verdict: ["Straight to camera, nothing else in shot", "Hold the laptop up next to your face", "Hands flat on the desk, look up"],
    takeaway: ["Type the fix while you say it", "Over your shoulder, deleting the bad ones", "Write it on a sticky note, stick it on the screen"],
    cta: ["Close the laptop, look up", "Pick up your coffee, look at the lens", "Lean back, screen glowing behind you"],
  },
  kitchen: {
    hook: ["Face to camera at the counter, sleeves up", "Close up of {it}, then tilt up to your face", "Put {it} down in front of the camera with a thud"],
    setup: ["Phone on a shelf, you moving round the kitchen", "Close on the thing you're not going to use", "Tea towel over your shoulder, look at the clock"],
    test: ["Straight down over the worktop, hands only", "Side on, close, while it goes in", "Phone against the tiles, start to finish"],
    proof: ["Slow close up, let them hear it", "Cut it open close to the lens", "Lift it out and turn it round"],
    turn: ["Back to your face, spoon in hand", "One bite, then look at the camera", "Lean on the counter, closer than before"],
    verdict: ["The plate, held up to the camera", "Put the plate on the table and step back", "Everyone's hands reaching in"],
    takeaway: ["Hands only, doing it while you say it", "Point at the bit that matters", "Close up of the one step people skip"],
    cta: ["Fork in hand, look at the lens", "Wipe the counter, look up", "Empty plate, then your face"],
  },
  garden: {
    hook: ["Crouch next to {it}, face at the same height", "Close on the leaves, then up to your face", "Walk out of the door already talking"],
    setup: ["Pan across the whole space so they see the size", "Hold up what you started with", "Stand where it all happens, hands on hips"],
    test: ["Hands in the soil, close", "Phone propped on a pot while you work", "Straight down, one step at a time"],
    proof: ["Slow close up of what grew", "Tip it out and show them", "Hold it next to your hand for size"],
    turn: ["Back to your face, closer", "Sit down on the step and say it", "Look at the plant, then at the camera"],
    verdict: ["Hold up the best one", "Stand back so the whole thing is in shot", "Straight to camera, muddy hands"],
    takeaway: ["Hands only, doing it while you say it", "Point at the exact spot", "Close up of the first step"],
    cta: ["Tea in hand, look at the lens", "Water something and look over", "Sit down next to it"],
  },
  bench: {
    hook: ["{it} on the table, your face behind it", "Close on your hands, then up to your face", "Pick {it} up and turn it to the camera"],
    setup: ["The whole table, tools and all", "Hold up the thing everyone tells you to use", "Close on the problem"],
    test: ["Straight down over your hands", "Side on, close, one step at a time", "Phone on a clamp, speed it up later"],
    proof: ["Run a finger along the finished edge", "Before and after, same angle", "Turn it round slowly in the light"],
    turn: ["Stop working and look up", "Back to your face, one step closer", "Put the tool down and say it"],
    verdict: ["The finished thing, held still", "Step back so the whole job is in shot", "Straight to camera, sleeves up"],
    takeaway: ["Hands only, doing it while you say it", "Close on the one step people skip", "Point at the exact spot"],
    cta: ["Sweep the table, look up", "Hold it up one last time", "Lean on the bench, look at the lens"],
  },
  mirror: {
    hook: ["Close on your face in window light", "Into the mirror, phone at chest height", "Hold {it} up next to your cheek"],
    setup: ["Everything laid out on the counter", "Close on the label", "One step back, half done"],
    test: ["Close on the one area you're working on", "Side on by the window", "Into the mirror, no cuts"],
    proof: ["Left side and right side, same light", "Turn your head slowly in daylight", "Close up, no filter, hold it still"],
    turn: ["Put it down and look at the camera", "Back to your face, one step closer", "Lean in to the lens"],
    verdict: ["Straight to camera, daylight only", "Full view, then close", "Hold it up and look at it, not at the lens"],
    takeaway: ["Hands only, doing it while you say it", "Close on the amount you use", "Slow it down for the tricky bit"],
    cta: ["Put the lid back on, look up", "Final look, then straight to the lens", "Turn off the mirror light"],
  },
  moving: {
    hook: ["Walk into shot already talking", "Phone on the ground, you above it", "Close on your face, out of breath"],
    setup: ["Wide, so they can see where you are", "Tie a lace while you say it", "Point at what you're about to do"],
    test: ["Side on, whole body in frame", "Phone against a water bottle, one full go", "From behind, then from the side"],
    proof: ["Same move, slowed down", "Show the watch or the count", "First try next to the last one"],
    turn: ["Stop, hands on knees, look up", "Back to your face, one step closer", "Sit down and say it"],
    verdict: ["Straight to camera, still in your kit", "Wide, standing where you finished", "Close on your face, no music"],
    takeaway: ["Do it once, slowly, while you say it", "Point at the part of the body that matters", "Wrong way, then right way"],
    cta: ["Pick up your bag, look at the lens", "Walk out of shot as you finish", "Drink some water, look up"],
  },
  talking: {
    hook: ["Face to camera, close, plain wall", "Walk towards the camera already talking", "Sit down as you start"],
    setup: ["Same spot, one step back", "Side on by a window", "Write the words on paper and hold them up"],
    test: ["Walk and talk, phone at arm's length", "Sit at a table, hands in shot", "Close on your notes, your voice over it"],
    proof: ["Hold up the page with the number on it", "Write it down while you say it", "Point at it on paper"],
    turn: ["Stop, look straight at the lens", "Lean in", "Back to the first spot, closer"],
    verdict: ["Straight to camera, nothing else in shot", "Put the paper down", "Hold still for a second after the line"],
    takeaway: ["Count it off on your fingers", "Write it on a card and hold it up", "Say it to the side, then to the lens"],
    cta: ["Same shot as the start, relaxed", "Stand up as you finish", "Stay on your face a second longer"],
  },
};

/** The first beat sets it up. After that nothing repeats, so every cut is a change. */
export function shotFor(role: BeatRole, setting: Setting, take: number, name: string | null, used: ReadonlySet<string>): string {
  const thing = name && name.split(" ").length <= 4 ? `the ${bareName(name).replace(/^whole /, "")}`.replace(/^the (?=\p{Lu}\p{Ll}+$)/u, "") : "it";
  const options = SHOTS[setting][role].map((shot) => shot.replace("{it}", thing));
  const fresh = options.filter((shot) => !used.has(shot));
  return pick(fresh.length > 0 ? fresh : options, take);
}
