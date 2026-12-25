"use client";

import { Field } from "@/components/ui/field";
import { TextArea } from "@/components/ui/inputs";
import { ordinal, stageOf } from "@/lib/prospects";
import { PROSPECTING_LIMITS } from "@/lib/settings";
import type { AgencyProfile, DayKey, ProspectPatch, RankedProspect } from "@/lib/types";
import { updateProspect } from "@/store";
import { MessageDraft } from "./message-draft";
import { saveStage } from "./save-stage";
import { ScoreLedger, ScoreTotal } from "./score-ledger";
import { Section } from "./section";
import { ShowThem } from "./show-them";
import { StageButtons } from "./stage-buttons";
import { TestCalls } from "./test-calls";

export interface ProspectDetailsProps {
  prospect: RankedProspect;
  /** How many shops are ranked. */
  total: number;
  patch: ProspectPatch;
  agency: AgencyProfile;
  today: DayKey;
}

/** Why to call this shop, what the tester heard, what to say, and how it went. */
export function ProspectDetails({ prospect, total, patch, agency, today }: ProspectDetailsProps) {
  const { id, rank, trade, testCalls } = prospect;
  return (
    <>
      <Section
        title={`Why it ranks ${ordinal(rank)} of ${total}`}
        aside={<ScoreTotal prospect={prospect} />}
      >
        <ScoreLedger prospect={prospect} />
      </Section>
      <Section title="What the tester heard">
        <TestCalls calls={testCalls} />
      </Section>
      <MessageDraft prospect={prospect} patch={patch} agency={agency} today={today} />
      <Section title="Follow up">
        <StageButtons
          label="Stage"
          value={stageOf(patch)}
          onChange={(stage) => saveStage(prospect, patch, stage)}
        />
        <Field
          label="Private note"
          hint="Only you see this. It stays in this browser."
          className="mt-4"
        >
          <TextArea
            rows={2}
            value={patch.note ?? ""}
            maxLength={PROSPECTING_LIMITS.note}
            onChange={(note) => updateProspect(id, { note: note || null })}
          />
        </Field>
      </Section>
      <ShowThem trade={trade} today={today} />
    </>
  );
}
