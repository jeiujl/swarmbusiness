"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { MessageBubble } from "@/components/phone/message-bubble";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { TextArea } from "@/components/ui/inputs";
import { firstText } from "@/lib/engine";
import { count, plural } from "@/lib/format";
import { measureText } from "@/lib/segments";
import { SETTINGS_LIMITS } from "@/lib/settings";
import { momentWhen } from "@/lib/settings-effects";
import { insertToken, unknownTokens, type GreetingToken } from "@/lib/settings-edit";
import { addSeconds, at, dayOf, formatDay, formatTime } from "@/lib/time";
import type { LocalIso, ShopSettings } from "@/lib/types";
import { useDesk } from "./desk";
import { PhoneScreen } from "./phone-screen";
import { Effect, SectionPanel } from "./section-panel";
import { useDraft } from "./use-draft";

type Greeting = keyof ShopSettings["greetings"];

const FILL_INS: readonly { token: GreetingToken; label: string }[] = [
  { token: "shop", label: "Shop name" },
  { token: "owner", label: "Owner" },
  { token: "opens", label: "Next opening" },
];

const INSERT_INTO: Readonly<Record<Greeting, string>> = {
  afterHours: "Insert into the after-hours text",
  onJob: "Insert into the daytime text",
};

/** Between the last ring and the text, in the preview. */
const TEXT_BACK_SEC = 8;
/** When to start mentioning how much still fits. */
const NEARLY_FULL = 80;

export function GreetingsSection() {
  const { settings, today, demoCalls } = useDesk();
  // The first two scripted calls ring in the evening and during the day.
  const night = at(today, demoCalls[0]?.scenario.missedAt ?? "19:42");
  const day = at(today, demoCalls[1]?.scenario.missedAt ?? "10:18");

  return (
    <SectionPanel section="greetings">
      <div className="grid grow @3xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <Editor greeting="afterHours" label="When you’re closed" />
        <Preview
          greeting="afterHours"
          moment={momentWhen("closed", night, settings.hours)}
          never="With these hours you never close, so nobody gets this text."
        />
        <Editor
          greeting="onJob"
          label="When the crew is on a job"
          className="border-t border-line"
        />
        <Preview
          greeting="onJob"
          moment={momentWhen("open", day, settings.hours)}
          never="With these hours you never open, so nobody gets this text."
          className="@3xl:border-t"
        />
      </div>
    </SectionPanel>
  );
}

function Editor({
  greeting,
  label,
  className = "",
}: {
  greeting: Greeting;
  label: string;
  className?: string;
}) {
  const { settings, change } = useDesk();
  const box = useRef<HTMLTextAreaElement>(null);
  /** Before the box is first entered its cursor is nowhere in particular, so words go at the end. */
  const [entered, setEntered] = useState(false);
  const [noRoom, setNoRoom] = useState(false);
  const { text, unusable, bind } = useDraft({
    stored: settings.greetings[greeting],
    store: (next) =>
      change((current) => ({
        ...current,
        greetings: { ...current.greetings, [greeting]: next },
      })),
  });

  const write = (next: string) => {
    setNoRoom(false);
    bind.onChange(next);
  };

  const insert = (token: GreetingToken) => {
    const element = box.current;
    if (!element) return;
    const selection = entered
      ? { start: element.selectionStart, end: element.selectionEnd }
      : { start: text.length, end: text.length };
    const insertion = insertToken(text, token, selection);
    if (!insertion) {
      setNoRoom(true);
      return;
    }
    // The cursor can only be placed once the new text is in the box.
    flushSync(() => write(insertion.text));
    element.focus();
    element.setSelectionRange(insertion.cursor, insertion.cursor);
  };

  const strays = unknownTokens(text);
  const left = SETTINGS_LIMITS.greeting - text.length;

  return (
    <div className={`min-w-0 p-4 ${className}`}>
      <Field
        label={label}
        error={
          unusable && (
            <span role="alert">
              A missed caller needs something to read. Until you write it, your last text stays in
              use.
            </span>
          )
        }
      >
        <TextArea
          ref={box}
          rows={3}
          className="supports-[field-sizing:content]:resize-none"
          maxLength={SETTINGS_LIMITS.greeting}
          {...bind}
          onChange={write}
          onFocus={() => {
            setEntered(true);
            bind.onFocus();
          }}
        />
      </Field>
      <div
        role="group"
        aria-label={INSERT_INTO[greeting]}
        className="mt-2.5 flex flex-wrap items-center gap-2"
      >
        <span className="mr-1 text-sm text-muted @max-md:basis-full">Insert</span>
        {FILL_INS.map(({ token, label: name }) => (
          <Button
            key={token}
            className="px-3"
            // Pressing a button would otherwise take the cursor out of the text first.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => insert(token)}
          >
            {name}
          </Button>
        ))}
      </div>
      {strays.length > 0 && (
        <p role="alert" className="mt-2.5 text-sm font-medium text-amber-800">
          {strays.join(" and ")} would go out exactly like that. RingBack only fills in {"{shop}"},{" "}
          {"{owner}"} and {"{opens}"}.
        </p>
      )}
      {noRoom ? (
        <p role="alert" className="mt-2.5 text-sm font-medium text-red-700">
          No room left. Take something out first.
        </p>
      ) : (
        left < NEARLY_FULL && (
          <p className="mt-2.5 text-sm text-muted">{plural(left, "character")} left</p>
        )
      )}
    </div>
  );
}

/** The finished text, word for word what the simulator plays. */
function Preview({
  greeting,
  moment,
  never,
  className,
}: {
  greeting: Greeting;
  /** When a caller would get this text. Null when the hours rule that out. */
  moment: LocalIso | null;
  never: string;
  className?: string;
}) {
  const { settings, shop, today } = useDesk();
  if (!moment) {
    return (
      <Effect className={className}>
        <p className="text-muted">{never}</p>
      </Effect>
    );
  }

  const text = firstText(settings.greetings[greeting], shop, settings, moment);
  const { characters, segments, room, costly } = measureText(text);
  const day = dayOf(moment) === today ? "" : ` on ${formatDay(moment)}`;
  return (
    <Effect className={className}>
      <PhoneScreen>
        <MessageBubble
          missedCall
          message={{
            id: `${greeting}-missed`,
            from: "system",
            text: `Call at ${formatTime(moment)}${day}, no answer`,
            at: moment,
          }}
        />
        <MessageBubble
          message={{
            id: greeting,
            from: "ringback",
            text,
            at: addSeconds(moment, TEXT_BACK_SEC),
          }}
        />
      </PhoneScreen>
      <p className="mt-2.5 text-sm text-muted">
        {count(characters)} characters, {plural(segments, "text segment")}.{" "}
        {costly.length > 0
          ? `With ${costly.join(" ")} in it, a segment only holds ${room}.`
          : segments > 1 && `One segment holds ${room}.`}
      </p>
    </Effect>
  );
}
