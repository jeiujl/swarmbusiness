import { countChars, draftId } from "../text";
import type { BioAudit, BioAuditInput, BioInput, BioVersion, Score } from "../types";
import { chooseTake } from "./bio-auditor/choose";
import { makePool } from "./bio-auditor/compose";
import { findFixes } from "./bio-auditor/fixes";
import { markUp } from "./bio-auditor/marks";
import { gatherMaterial, searchName } from "./bio-auditor/material";
import { readBio } from "./bio-auditor/read";
import { scoreBio, scoreReading } from "./bio-auditor/score";

export { scoreBio } from "./bio-auditor/score";

/** From here up a bio is doing its job, so the versions only move and polish what's there. */
const STRONG = 85;

/** Instagram's limit for the name field. */
const NAME_MAX_CHARS = 64;

function nameWith(bio: BioInput, keyword: string | null, isThere: boolean): string {
  const named = `${bio.displayName.trim() || "[your name]"} | ${keyword ?? "[what people search for]"}`;
  return isThere || countChars(named) > NAME_MAX_CHARS ? bio.displayName : named;
}

/** Scores the bio, marks it up, and drafts three to choose from. Every version is scored by the same checks. */
export function auditBio({ bio, voice, variant = 0 }: BioAuditInput): BioAudit {
  const read = readBio(bio, voice);
  const before = scoreReading(read);
  const isStrong = before.total >= STRONG;
  const material = gatherMaterial(read, voice);

  const scored = new Map<string, Score>();
  const score = (draft: BioInput) => {
    const known = scored.get(draft.bio) ?? scoreBio(draft, voice);
    scored.set(draft.bio, known);
    return known;
  };
  const name = nameWith(bio, searchName(read, material), read.nameField.length > 0 || read.isForeign);
  const drafts = chooseTake({ read, pool: makePool(read, material, voice, isStrong), name, before: before.total, score }, variant);
  const rewrites = drafts.map((draft, at): BioVersion => ({
    id: draftId(`bio:${variant}:${at}`, draft.bio.bio),
    angle: draft.angle,
    bio: draft.bio,
    score: draft.score,
    chars: countChars(draft.bio.bio),
  }));

  return {
    before: { id: draftId("bio:before", bio.bio), angle: isStrong ? "Your bio now. It's already good." : "Your bio now", bio, score: before, chars: countChars(bio.bio) },
    marks: markUp(read),
    rewrites,
    fixes: findFixes(read, before, drafts),
  };
}
