import { Bubble } from "@/components/ui/Bubble";
import { VOICES } from "@/content/landing";
import { Hug } from "./Hug";
import { Section } from "./Section";
import { Tally } from "./Tally";
import "./voices.css";

/** A group chat about TextPilot. The visitor's part is the heading and it's real; the rest is made up, and it says so. */
export function Voices() {
  return (
    <Section id="voices">
      <Hug className="landing-voices">
        <div>
          <Tally />
          <Said by={VOICES.slice(0, 2)} />
        </div>
        <Said by={VOICES.slice(2)} />
      </Hug>
    </Section>
  );
}

function Said({ by }: { by: typeof VOICES }) {
  return (
    <ul aria-label="Samples">
      {by.map(({ from, texts }) => (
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
  );
}
