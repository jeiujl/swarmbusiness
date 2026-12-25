import type { Verdict as VerdictText } from "@/lib/types";

/** Figures, and words such as "fit-out" that must not break at the hyphen. */
const MARKED = /(\$[\d,.]*\d[MKB]?|\d[\d,.]*\d%?|\d%?|[a-z]+-[a-z]+)/;
const isFigure = (part: string) => /^[$\d]/.test(part);

/** The answer in plain words. Its figures stand out from the sentence, so the eye can skim them. */
export function Verdict({ headline, body }: Pick<VerdictText, "headline" | "body">) {
  return (
    <section aria-label="Verdict" className="border-t px-4 pt-4 pb-5 @lg:px-5">
      <h3 className="text-heading">{headline}</h3>
      <p className="mt-2 text-body text-ink-2">
        {body.split(MARKED).map((part, i) =>
          i % 2 === 0 ? (
            part
          ) : (
            <span key={i} className={isFigure(part) ? "font-medium text-ink" : "whitespace-nowrap"}>
              {part}
            </span>
          ),
        )}
      </p>
    </section>
  );
}
