import type { TellFlag, VoiceProfile } from "../../types";
import { replaceDashes } from "./dashes";
import { detect, idFor, toFlag } from "./detect";
import { change, openDraft, type Draft, type NotedEdit } from "./draft";
import { mend } from "./mend";
import { prune } from "./prune";
import { SECOND_CHOICE, likeCase } from "./match";
import { readDraft, spanAt, type Reading } from "./read";
import { NOTHING_LEFT } from "./score";
import type { Tell } from "./tell";
import { matchContractions } from "./voice-match";

/** Mending one tell can bring out another, so the edit goes round until the detector is quiet. */
const MAX_ROUNDS = 6;

/** "Uses their ideas and uses every meeting": the second one gets another word. */
function varied(tells: readonly Tell[], reading: Reading): Tell[] {
  const said = new Set<string>();
  return tells.map((tell) => {
    const [edit] = tell.edits;
    const word = edit?.text.toLowerCase() ?? "";
    const other = SECOND_CHOICE[word];
    if (!edit || !other || tell.edits.length > 1) return tell;
    const key = `${spanAt(reading.sentences, tell.start)?.start}:${word}`;
    if (!said.has(key)) {
      said.add(key);
      return tell;
    }
    return { ...tell, edits: [{ ...edit, text: likeCase(edit.text, other) }] };
  });
}

/** Writes the first repair for each tell into the draft and notes what still has to be decided. */
function carryOut(draft: Draft, tells: readonly Tell[]): Draft {
  const edits = tells.flatMap((tell): NotedEdit[] => {
    const flagIds = [idFor(tell)];
    // An emoji in the wrong place says nothing about the words next to it.
    const quiet = tell.wordOnly || tell.category === "emoji-bullets";
    return tell.edits.map((edit) => ({ ...edit, flagIds, quiet, drops: tell.dropsSentence, vague: tell.vague }));
  });
  const isDash = (tell: Tell) => tell.category === "em-dash";
  return change(
    {
      ...draft,
      dashes: tells.filter(isDash).map((tell) => ({ at: tell.start, flagIds: [idFor(tell)] })),
      reveals: tells.flatMap((tell) => (tell.reveal ? [{ ...tell.reveal, flagIds: [idFor(tell)] }] : [])),
    },
    edits,
  );
}

/** Marks everything so far as done, so the next round only looks at its own changes. */
const settle = (draft: Draft): Draft => ({ ...draft, touches: draft.touches.map((touch) => ({ ...touch, quiet: true, mended: true })) });

function editOnce(draft: Draft, tells: readonly Tell[], voice: VoiceProfile | undefined): Draft {
  return settle(replaceDashes(prune(mend(carryOut(draft, tells))), voice));
}

export interface Edited {
  draft: Draft;
  /** Flags on the original text, each with what it really became. */
  flags: TellFlag[];
}

export function editDraft(text: string, voice: VoiceProfile | undefined): Edited {
  const reading = readDraft(text);
  const tells = varied(detect(reading, voice), reading);
  if (tells.length === 0) return { draft: openDraft(text), flags: [] };

  const places = new Map(tells.map((tell) => [idFor(tell), { start: tell.start, end: tell.end }]));
  let draft = editOnce({ ...openDraft(text), places }, tells, voice);
  draft = matchContractions(draft, voice);
  for (let round = 1; round < MAX_ROUNDS; round++) {
    const left = detect(readDraft(draft.text), voice);
    if (left.length === 0) break;
    draft = editOnce(draft, left, voice);
  }

  if (draft.text.trim() === "") {
    const flagIds = tells.map(idFor);
    draft = change(draft, [{ start: 0, end: draft.text.length, text: NOTHING_LEFT, flagIds }]);
    return { draft, flags: tells.map((tell) => ({ ...toFlag(text, tell), replacement: null })) };
  }
  const flags = tells.map((tell) => {
    const place = draft.places.get(idFor(tell))!;
    return { ...toFlag(text, tell), replacement: draft.text.slice(place.start, place.end).trim() || null };
  });
  return { draft, flags };
}
