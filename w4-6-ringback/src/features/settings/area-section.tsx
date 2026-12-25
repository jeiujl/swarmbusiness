"use client";

import { MessageBubble } from "@/components/phone/message-bubble";
import { Button } from "@/components/ui/button";
import { ChipInput } from "@/components/ui/chip-input";
import { Field } from "@/components/ui/field";
import { servesArea } from "@/lib/engine";
import { money, plural } from "@/lib/format";
import { SETTINGS_LIMITS } from "@/lib/settings";
import { areaDecision, workOutside } from "@/lib/settings-effects";
import { useDesk } from "./desk";
import { PhoneScreen } from "./phone-screen";
import { SectionPanel, SplitBody } from "./section-panel";

export function AreaSection() {
  const { settings, month, change } = useDesk();
  const { serviceAreas } = settings;
  const outside = workOutside(month, serviceAreas);

  return (
    <SectionPanel section="area">
      <SplitBody effect={<AreaPreview />}>
        <Field
          label="Towns and neighbourhoods"
          hint="Type them the way callers do. Capitals and accents make no difference."
        >
          <ChipInput
            placeholder="Add a place"
            maxLength={SETTINGS_LIMITS.serviceArea}
            maxEntries={SETTINGS_LIMITS.serviceAreas}
            value={serviceAreas}
            onChange={(next) => change((current) => ({ ...current, serviceAreas: next }))}
          />
        </Field>
        {serviceAreas.length === 0 ? (
          <p role="alert" className="mt-2.5 text-sm font-medium text-red-700">
            The list is empty, so every caller is turned down, wherever they are. Add at least one
            place.
          </p>
        ) : (
          outside.booked > 0 && (
            <p role="status" className="mt-2.5 text-sm font-medium text-amber-800">
              {`${plural(outside.booked, "job")} worth ${money(outside.revenue)} in the last 30 days came from ${listOf(outside.areas)}. RingBack would turn ${outside.booked === 1 ? "it" : "them"} down now.`}
            </p>
          )
        )}
      </SplitBody>
    </SectionPanel>
  );
}

/** "Leslieville", "Leslieville and Riverdale", "Leslieville, Riverdale and 3 more places" */
function listOf(places: readonly string[]): string {
  const [first = "", second, ...rest] = places;
  if (!second) return first;
  if (rest.length === 0) return `${first} and ${second}`;
  return `${first}, ${second} and ${plural(rest.length, "more place", "more places")}`;
}

/** The scripted caller who lives too far out, heard with the places that are on the list. */
function AreaPreview() {
  const { settings, demoCalls, change } = useDesk();
  const call = demoCalls.find(({ scenario }) => scenario.kind === "out_of_area");
  const town = call?.run.call.caller.area;
  const decision = call && areaDecision(call.run, settings.intakeQuestions);
  if (!call || !town || !decision) return null;

  const { address, inArea, after } = decision;
  const note = {
    id: "decision",
    from: "system",
    text: inArea ? `${town} is on your list` : `${town} is not on your list`,
    at: address.at,
  } as const;
  const toggle = () =>
    change((current) => {
      const { serviceAreas } = current;
      return {
        ...current,
        serviceAreas: servesArea(serviceAreas, town)
          ? serviceAreas.filter((area) => !servesArea([area], town))
          : [...serviceAreas, town],
      };
    });

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2.5">
        <h3 className="min-w-0 flex-1 basis-40 text-xl">
          {inArea ? `A caller from ${town} gets a visit` : `A caller from ${town} is turned down`}
        </h3>
        <Button onClick={toggle}>{inArea ? `Take out ${town}` : `Add ${town}`}</Button>
      </div>
      <PhoneScreen className="mt-3">
        {[address, note, ...after].map((message) => (
          <MessageBubble
            key={message.id}
            message={message}
            callerName={call.scenario.caller.firstName}
          />
        ))}
      </PhoneScreen>
    </>
  );
}
