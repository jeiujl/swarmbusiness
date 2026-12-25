import { UnsentText } from "@/components/ui/UnsentText";
import { QUESTIONS } from "@/content/landing";
import { Section } from "./Section";
import "./questions.css";

const structured = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: QUESTIONS.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
};

/** Every question twice: the way a page would put it, and the way you'd text it. */
export function Questions() {
  return (
    <Section id="faq">
      <h2 className="font-display text-title">You probably have questions.</h2>
      <p className="mt-5 max-w-[30em] text-lede text-balance text-ink-2">Open one for the short answer. Or send it, and let TextPilot answer for itself.</p>
      <ul className="landing-questions">
        {QUESTIONS.map(({ q, a, ask }, i) => (
          <li key={q}>
            {/* The first starts open. On a phone that's what shows there is a text inside each one. */}
            <details open={i === 0}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
            <UnsentText text={ask} className="landing-try" />
          </li>
        ))}
      </ul>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, "\\u003c") }} />
    </Section>
  );
}
