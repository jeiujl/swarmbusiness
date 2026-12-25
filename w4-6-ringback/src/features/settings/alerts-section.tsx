"use client";

import type { ReactNode } from "react";
import { MessageBubble } from "@/components/phone/message-bubble";
import { Field } from "@/components/ui/field";
import { NumberInput, TextInput } from "@/components/ui/inputs";
import { Lamp } from "@/components/ui/lamp";
import { Switch } from "@/components/ui/toggles";
import { cn } from "@/lib/cn";
import { ESCALATION_LABEL } from "@/lib/labels";
import { SETTINGS_LIMITS } from "@/lib/settings";
import { ownerAlertIn } from "@/lib/settings-effects";
import { maskTypedNumber } from "@/lib/settings-edit";
import { formatClock } from "@/lib/time";
import type { EscalationSettings, EscalationTrigger } from "@/lib/types";
import { useDesk } from "./desk";
import { PhoneScreen } from "./phone-screen";
import { SectionPanel, SplitBody } from "./section-panel";
import { useDraft } from "./use-draft";

export function AlertsSection() {
  const { settings, change } = useDesk();
  const { rules, highValueThreshold, noReplyMinutes } = settings.escalation;
  const edit = (part: Partial<EscalationSettings>) =>
    change((current) => ({ ...current, escalation: { ...current.escalation, ...part } }));

  return (
    <SectionPanel section="alerts">
      <SplitBody effect={<AlertsPreview />}>
        <OwnerFields onEdit={edit} />
        <ul>
          <AlertRule trigger="emergency" when="The caller used one of your emergency words." />
          <AlertRule trigger="high_value" when="The job is worth this much or more.">
            <NumberInput
              aria-label="A big job starts at"
              prefix="$"
              min={1}
              max={SETTINGS_LIMITS.jobValue}
              disabled={!rules.high_value}
              value={highValueThreshold}
              onChange={(amount) => edit({ highValueThreshold: amount })}
            />
          </AlertRule>
          <AlertRule trigger="asks_for_person" when="The caller would rather talk to somebody." />
          <AlertRule
            trigger="angry_caller"
            when="The caller is unhappy about earlier work or a bill."
          />
          <AlertRule trigger="no_reply" when="The caller stops answering halfway, for this long.">
            <NumberInput
              aria-label="Minutes of silence"
              suffix="min"
              min={SETTINGS_LIMITS.minNoReplyMinutes}
              max={SETTINGS_LIMITS.maxNoReplyMinutes}
              disabled={!rules.no_reply}
              value={noReplyMinutes}
              onChange={(minutes) => edit({ noReplyMinutes: minutes })}
            />
          </AlertRule>
        </ul>
      </SplitBody>
    </SectionPanel>
  );
}

function OwnerFields({ onEdit }: { onEdit: (part: Partial<EscalationSettings>) => void }) {
  const { ownerName, ownerNumber } = useDesk().settings.escalation;
  const name = useDraft({ stored: ownerName, store: (next) => onEdit({ ownerName: next }) });
  const number = useDraft({
    stored: ownerNumber,
    store: (next) => onEdit({ ownerNumber: next }),
    read: maskTypedNumber,
  });

  return (
    <div className="grid gap-x-4 gap-y-3 pb-4 @xl:grid-cols-2">
      <Field
        label="Owner’s name"
        hint="Alerts say it, and so do texts with the owner filled in."
        error={
          name.unusable && (
            <span role="alert">Type a name. Until then the last one stays in use.</span>
          )
        }
      >
        <TextInput autoComplete="off" maxLength={SETTINGS_LIMITS.ownerName} {...name.bind} />
      </Field>
      <Field
        label="Alerts go to"
        hint="Type all ten digits. Only the first three and last two are kept."
        error={
          number.unusable && (
            <span role="alert">Type all ten digits. Until then the last number stays in use.</span>
          )
        }
      >
        <TextInput
          type="tel"
          autoComplete="off"
          className="font-mono"
          maxLength={SETTINGS_LIMITS.ownerNumber}
          {...number.bind}
          onFocus={(event) => {
            number.bind.onFocus();
            // A masked number can only be typed over, never corrected in the middle.
            event.currentTarget.select();
          }}
        />
      </Field>
    </div>
  );
}

function AlertRule({
  trigger,
  when,
  children,
}: {
  trigger: EscalationTrigger;
  when: string;
  /** The amount or the minutes that go with it. */
  children?: ReactNode;
}) {
  const { settings, change } = useDesk();
  return (
    <li className="border-t border-line py-3 last:pb-0">
      <Switch
        label={ESCALATION_LABEL[trigger]}
        hint={when}
        checked={settings.escalation.rules[trigger]}
        onChange={(on) =>
          change((current) => ({
            ...current,
            escalation: {
              ...current.escalation,
              rules: { ...current.escalation.rules, [trigger]: on },
            },
          }))
        }
      />
      {children && <div className="mt-2 w-32">{children}</div>}
    </li>
  );
}

/** A phone number breaks after its hyphens. A word joiner behind each one keeps it on one line. */
const keepNumbersWhole = (text: string) => text.replaceAll(/-(?=[•\d])/g, "-\u2060");

/** Which of the shop's scripted calls would reach the owner under these rules, and how it reads. */
function AlertsPreview() {
  const { settings, demoCalls } = useDesk();
  const { ownerName } = settings.escalation;
  const calls = demoCalls
    .map(({ scenario, run }) => ({ scenario, alert: ownerAlertIn(run) }))
    .sort((a, b) => a.scenario.missedAt.localeCompare(b.scenario.missedAt));
  const alerts = calls.flatMap(({ alert }) => alert ?? []);
  // The first scripted call is the evening emergency, the one everybody has just heard about.
  const first = demoCalls[0];
  const example = (first && ownerAlertIn(first.run)) ?? alerts[0];

  return (
    <div className="@3xl:sticky @3xl:top-[calc(var(--console-h)+1.25rem)]">
      <h3 className="text-xl">
        {alerts.length === 0
          ? `${ownerName} hears about none of the ${calls.length} demo calls`
          : `${ownerName} hears about ${alerts.length} of the ${calls.length} demo calls`}
      </h3>
      {example && (
        <PhoneScreen className="mt-3">
          <MessageBubble
            showTime
            message={{
              id: "alert",
              from: "ringback",
              text: keepNumbersWhole(example.text),
              at: example.at,
            }}
          />
        </PhoneScreen>
      )}
      <ul className="mt-2.5 divide-y divide-line">
        {calls.map(({ scenario, alert }) => (
          <li
            key={scenario.id}
            className={cn("flex items-baseline gap-2.5 py-1.5 text-sm", !alert && "text-muted")}
          >
            <Lamp tone={alert ? "amber" : "off"} size="sm" className="translate-y-px" />
            <span className="min-w-0 flex-1">
              {scenario.title}
              <span className="sr-only">{alert ? ": " : ", no alert"}</span>
              {alert && <span className="block text-muted">{alert.reason}</span>}
            </span>
            <time className="font-mono whitespace-nowrap">{formatClock(scenario.missedAt)}</time>
          </li>
        ))}
      </ul>
    </div>
  );
}
