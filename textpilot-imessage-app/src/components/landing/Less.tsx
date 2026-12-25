import { LessTyping } from "./LessTyping";
import { Section } from "./Section";

/** The argument of the page, made by the visitor's own hand. */
export function Less() {
  return (
    <Section id="less">
      <LessTyping>
        <h2 className="font-display text-title">
          <span className="block">The more you text, </span>
          <span className="block">the less you type.</span>
        </h2>
        <p className="mt-5 max-w-[22em] text-lede text-balance text-ink-2">The same Friday dinner on day&nbsp;1, day&nbsp;30 and day&nbsp;90. Drag to see what you stop having to say.</p>
      </LessTyping>
    </Section>
  );
}
