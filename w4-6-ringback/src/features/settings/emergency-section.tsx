"use client";

import { useState } from "react";
import { MessageBubble } from "@/components/phone/message-bubble";
import { Button } from "@/components/ui/button";
import { ChipInput } from "@/components/ui/chip-input";
import { Field } from "@/components/ui/field";
import { TextArea } from "@/components/ui/inputs";
import { UrgencyFlag } from "@/components/ui/urgency-flag";
import { SETTINGS_LIMITS } from "@/lib/settings";
import { judgeMessage, type Verdict } from "@/lib/settings-edit";
import { useDesk } from "./desk";
import { PhoneScreen } from "./phone-screen";
import { SAMPLE_TEXTS } from "./samples";
import { SectionPanel, SplitBody } from "./section-panel";

export function EmergencySection() {
  const { settings, change } = useDesk();
  return (
    <SectionPanel section="emergency">
      <SplitBody effect={<TryAMessage />}>
        <Field
          label="Words and phrases"
          hint="Endings don’t matter: “flood” also finds “flooding” and “flooded”. Neither do capitals."
        >
          <ChipInput
            tone="red"
            placeholder="Add a word"
            maxLength={SETTINGS_LIMITS.keyword}
            maxEntries={SETTINGS_LIMITS.keywords}
            value={settings.emergencyKeywords}
            onChange={(emergencyKeywords) =>
              change((current) => ({ ...current, emergencyKeywords }))
            }
          />
        </Field>
        {settings.emergencyKeywords.length === 0 && (
          <p role="alert" className="mt-2.5 text-sm font-medium text-amber-800">
            With no words here, nothing a caller writes counts as an emergency.
          </p>
        )}
      </SplitBody>
    </SectionPanel>
  );
}

function TryAMessage() {
  const { settings, shop, today } = useDesk();
  const samples = SAMPLE_TEXTS[shop.trade];
  const [text, setText] = useState(samples[0].text);
  const { emergencyKeywords } = settings;
  const verdict = judgeMessage(text, emergencyKeywords);

  return (
    <>
      <Field label="Try a message">
        <TextArea
          rows={2}
          maxLength={320}
          className="supports-[field-sizing:content]:resize-none"
          placeholder="Type what a caller might write"
          value={text}
          onChange={setText}
        />
      </Field>
      <div
        role="group"
        aria-label="Fill in a message"
        className="mt-2.5 flex flex-wrap items-center gap-2"
      >
        <span className="mr-1 text-sm text-muted">Fill in</span>
        {samples.map((sample) => (
          <Button key={sample.label} className="px-3" onClick={() => setText(sample.text)}>
            {sample.label}
          </Button>
        ))}
      </div>
      {text.trim() && (
        <PhoneScreen className="mt-3">
          <MessageBubble
            message={{
              id: "try",
              from: "caller",
              text,
              at: `${today}T19:42:41`,
              keywords: emergencyKeywords,
            }}
          />
        </PhoneScreen>
      )}
      <div role="status" className="mt-3 flex flex-col items-start gap-2">
        {text.trim() ? (
          <>
            {verdict.emergency ? (
              <UrgencyFlag urgency="emergency" variant="block" />
            ) : (
              <span className="rounded-sm bg-steel-200 px-2.5 pt-1 pb-1.5 font-display text-lg leading-none font-bold">
                Not an emergency
              </span>
            )}
            <VerdictWords verdict={verdict} />
          </>
        ) : (
          <p className="text-muted">Type a message to see how RingBack would take it.</p>
        )}
      </div>
    </>
  );
}

const quote = (words: readonly string[]) =>
  words.map((word) => `“${word}”`).join(words.length > 2 ? ", " : " and ");

function VerdictWords({ verdict }: { verdict: Verdict }) {
  const { settings } = useDesk();
  const { ownerName, rules } = settings.escalation;
  const { emergency, because, ruledOut } = verdict;
  const denied =
    ruledOut.length > 0 &&
    `${quote(ruledOut)} ${ruledOut.length === 1 ? "doesn’t" : "don’t"} count, because the message rules ${ruledOut.length === 1 ? "it" : "them"} out.`;

  if (!emergency) {
    return (
      <p>
        {denied || "None of your words are in it."} RingBack goes by the kind of job instead: same
        day or routine.
      </p>
    );
  }
  return (
    <p>
      {`Because of ${quote(because)}. RingBack offers the soonest visit it can`}
      {rules.emergency
        ? ` and alerts ${ownerName}.`
        : `. ${ownerName} isn’t alerted: that rule is off.`}
      {denied && ` ${denied}`}
    </p>
  );
}
