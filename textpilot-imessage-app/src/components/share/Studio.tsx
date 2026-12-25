"use client";

import { useEffect, useId, type CSSProperties } from "react";
import { UnsentText } from "@/components/ui/UnsentText";
import type { Format } from "@/lib/share/layout";
import type { PosterTheme } from "@/lib/share/palette";
import { SCENARIOS } from "@/lib/sim/data";
import type { ScenarioId } from "@/lib/sim/types";
import { useTheme } from "@/lib/theme";
import { Actions } from "./Actions";
import { Caption } from "./Caption";
import { Contents } from "./Contents";
import { Preview } from "./Preview";
import { Referral } from "./Referral";
import { follow, matchTheme, setFormat, setTheme, useStudio } from "./studio";

type Option<T> = { value: T; label: string; name?: string };

const FORMATS: Option<Format>[] = [
  { value: "story", label: "Story" },
  { value: "square", label: "Square" },
  { value: "link", label: "Link", name: "Link preview" },
];

const THEMES: Option<PosterTheme>[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

/** A few choices of which exactly one is on. Real radio buttons, so arrow keys work. */
function Choice<T extends string>({ legend, options, value, onChange }: { legend: string; options: Option<T>[]; value: T; onChange: (value: T) => void }) {
  const group = useId();
  const at = options.findIndex((o) => o.value === value);
  return (
    <fieldset className="share-choice" style={{ "--share-count": options.length, "--share-on": at } as CSSProperties}>
      <legend className="sr-only">{legend}</legend>
      <span className="share-choice-thumb" aria-hidden="true" />
      {options.map((o) => (
        <label key={o.value}>
          <input type="radio" name={group} value={o.value} checked={o.value === value} onChange={() => onChange(o.value)} aria-label={o.name} />
          <span>{o.label}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** Things to try that come out as three quite different posters. */
const TRY: ScenarioId[] = ["flight", "receipt", "briefing"];

/** Where the visitor's own messages will be, once there are some. */
function Invitation() {
  const id = useId();
  return (
    <section aria-labelledby={id} className="share-invitation">
      <h3 id={id} className="text-body font-semibold">
        Make one of your own
      </h3>
      <p className="text-body text-ink-2">Text it something. Your conversation shows up here, ready to send to someone.</p>
      <div className="share-queue">
        {TRY.map((scenario) => (
          <UnsentText key={scenario} scenario={scenario} text={SCENARIOS[scenario].text} />
        ))}
      </div>
    </section>
  );
}

export default function Studio() {
  const ready = useStudio((s) => !!s.now);
  const sample = useStudio((s) => s.now?.sample);
  const format = useStudio((s) => s.now?.format ?? "story");
  const theme = useStudio((s) => s.now?.theme ?? "light");
  const page = useTheme();
  useEffect(follow, []);
  useEffect(() => matchTheme(page), [page]);

  return (
    <div className="share-studio" data-testid="share-studio" data-ready={ready} data-sample={sample}>
      <div className="share-left">
        <Preview />
        {sample === false ? <Caption /> : <p className="share-label">{sample && "This one is a sample. Text it something and yours takes its place."}</p>}
      </div>
      <div className="share-right">
        <div className="share-choices">
          <Choice legend="Shape" options={FORMATS} value={format} onChange={setFormat} />
          <Choice legend="Colours" options={THEMES} value={theme} onChange={setTheme} />
        </div>
        <Actions />
        {sample === true && <Invitation />}
        {sample === false && <Contents />}
      </div>
      <Referral />
    </div>
  );
}
