import type { Verdict as VerdictText } from "@/lib/types";

const FIGURE = /(\$[\d,.]*\d[MKB]?|\d[\d,.]*\d%?|\d%?)/;

/** The answer in plain words. Its figures stand out from the sentence, so the eye can skim them. */
export function Verdict({ headline, body }: Pick<VerdictText, "headline" | "body">) {
  return (
    <section aria-label="Verdict" className="border-t px-4 pt-4 pb-5 @lg:px-5">
      <h3 className="text-heading">{headline}</h3>
      <p className="mt-2 text-body text-ink-2">
        {body.split(FIGURE).map((part, i) =>
          FIGURE.test(part) ? (
            <span key={i} className="font-medium text-ink">
              {part}
            </span>
          ) : (
            part
          ),
        )}
      </p>
    </section>
  );
}
