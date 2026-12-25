import { Bubble } from "@/components/ui/Bubble";
import { VOICES } from "@/content/landing";
import { Section } from "./Section";
import { Tally } from "./Tally";
import "./voices.css";

/** What the visitor has done first, then what we made up, and it says which is which. */
export function Voices() {
  return (
    <Section id="voices">
      <Tally />
      <p className="landing-samples">
        <strong>These are samples.</strong> We wrote them for the demo, because nobody has TextPilot yet.
      </p>
      <ul className="landing-voices">
        {VOICES.map(({ from, texts }) => (
          <li key={from}>
            <p>{from}</p>
            {texts.map((text, i) => (
              <Bubble key={text} side="left" tone="gray" tail={i === texts.length - 1}>
                {text}
              </Bubble>
            ))}
          </li>
        ))}
      </ul>
    </Section>
  );
}
