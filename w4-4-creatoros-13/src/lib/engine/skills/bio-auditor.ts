import { BIO_RUBRIC } from "../rubrics";
import { countChars, draftId } from "../text";
import type { BioAudit, BioAuditInput, BioInput, Score, VoiceProfile } from "../types";

// STUB: replaced by the Audit & Drafts Engine.
export function scoreBio(_bio: BioInput, _voice?: VoiceProfile): Score {
  return {
    total: 0,
    lines: BIO_RUBRIC.map((line) => ({
      id: line.id,
      label: line.label,
      max: line.max,
      earned: 0,
      checks: line.checks.map((check) => ({ ...check, earned: 0, note: "" })),
    })),
  };
}

export function auditBio({ bio, voice }: BioAuditInput): BioAudit {
  return {
    before: {
      id: draftId("bio:before", bio.bio),
      angle: "Your bio now",
      bio,
      score: scoreBio(bio, voice),
      chars: countChars(bio.bio),
    },
    marks: [],
    rewrites: [],
    fixes: [],
  };
}
