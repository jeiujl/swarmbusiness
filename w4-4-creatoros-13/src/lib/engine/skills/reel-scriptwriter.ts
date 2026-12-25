import { readMaterial } from "../brief/material";
import { BEAT_LABELS, WORDS_PER_MINUTE } from "../rubrics";
import { capitalize, countWords, draftId, fold } from "../text";
import type { ReelBeat, ReelInput, ReelScript } from "../types";
import { fitTo, partsFor } from "./reel-scriptwriter/arrange";
import { pickHashtags, titleFor, writeCaption } from "./reel-scriptwriter/caption";
import type { Scene } from "./reel-scriptwriter/lines";
import { writeNotes } from "./reel-scriptwriter/notes";
import { openReel } from "./reel-scriptwriter/opening";
import { screenText } from "./reel-scriptwriter/screen";
import { isTheirSubject, settingFor } from "./reel-scriptwriter/setting";
import { shotFor } from "./reel-scriptwriter/shots";

const WAYS_TO_TELL_IT = 3;

/** Seconds at the speaking pace, to one decimal. Worked out from the running total, so rounding never leaves a gap. */
const secondsFor = (words: number) => Math.round((words / WORDS_PER_MINUTE) * 600) / 10;

/** Writes one reel in the creator's voice, timed to be read out loud. */
export function writeReel(input: ReelInput): ReelScript {
  const { voice, brief, seconds: targetSeconds, variant = 0 } = input;
  const m = readMaterial(brief, voice);
  const scene: Scene = {
    m,
    opening: openReel(input, m),
    take: Number.isFinite(variant) ? Math.abs(Math.trunc(variant)) % WAYS_TO_TELL_IT : 0,
    setting: settingFor(brief, voice),
    ownSubject: isTheirSubject(brief, voice),
  };

  const screens = new Set<string>();
  const shots = new Set<string>();
  let words = 0;
  const beats = fitTo(targetSeconds, partsFor(scene), scene).map(({ part, text }, index): ReelBeat => {
    // The hook is said exactly as it was picked. Everything after it is written to match.
    const spoken = part.about === "hook" ? text : m.say(text);
    const start = secondsFor(words);
    words += countWords(spoken);
    const onScreen = screenText(part.about, spoken, scene, screens);
    const shot = shotFor(part.role, scene.setting, scene.take, m.name, shots);
    screens.add(fold(onScreen));
    shots.add(shot);
    return { id: draftId(`beat-${index + 1}`, spoken), role: part.role, label: BEAT_LABELS[part.role], start, end: secondsFor(words), spoken, onScreen, shot };
  });

  const caption = writeCaption(scene);
  const said = fold(`${beats.map((beat) => beat.spoken).join(" ")} ${caption}`);
  const seconds = secondsFor(words);
  return {
    id: draftId("reel", beats.map((beat) => beat.spoken).join(" ")),
    title: capitalize(titleFor(m)),
    beats,
    seconds,
    targetSeconds,
    words,
    caption,
    hashtags: pickHashtags(m),
    usedPhrases: voice.phrases.map((phrase) => phrase.text).filter((text) => said.includes(fold(text))),
    notes: writeNotes(m, scene.opening, beats, seconds, targetSeconds, words),
  };
}

/** The whole script as one block of spoken text. */
export function spokenText(script: ReelScript): string {
  return script.beats.map((beat) => beat.spoken).join(" ");
}
