import { CREDITS, DEMO_ORIGINS, ORIGIN_KINDS, type OriginKind } from "@/lib/data/provenance";
import { Column, Columns, Fact } from "./columns";
import { DataSection } from "./section";

const KINDS = Object.keys(ORIGIN_KINDS) as OriginKind[];

/** Tells real from invented, and credits the sources that ask for it. */
export function ProvenanceSection() {
  return (
    <DataSection
      title="What is real in the demo"
      note="The demo is a model of Toronto to try CityGap with. It is not official statistics."
    >
      <Columns>
        {KINDS.map((kind) => (
          <Column key={kind} title={ORIGIN_KINDS[kind].label} note={ORIGIN_KINDS[kind].meaning}>
            {DEMO_ORIGINS.filter((origin) => origin.kind === kind).map(({ part, origin }) => (
              <Fact key={part} term={part}>
                {origin}
              </Fact>
            ))}
          </Column>
        ))}
      </Columns>
      <h3 className="mt-9 text-title">Sources and licenses</h3>
      <ul className="mt-2 space-y-2.5">
        {CREDITS.map(({ source, used, statement, link }) => (
          <li key={source} className="max-w-200 text-ink-2">
            <span className="font-medium text-ink">{source}.</span> {used} {statement}{" "}
            <a
              href={link.url}
              rel="noreferrer"
              target="_blank"
              className="underline decoration-rule-strong underline-offset-3 hover:text-ink hover:decoration-ink"
            >
              Read the terms
            </a>
          </li>
        ))}
      </ul>
    </DataSection>
  );
}
