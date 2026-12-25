import type { ReactNode } from "react";
import { FEEDS } from "@/lib/data/adapters";
import { SCHEMAS } from "@/lib/data/schema";
import { Column, Columns, Fact } from "./columns";
import { DataSection } from "./section";

const LINK = "underline decoration-rule-strong underline-offset-3 hover:text-ink hover:decoration-ink";

/** The public sources that are prepared, and how far each one has been tried. */
export function FeedSection() {
  return (
    <DataSection
      title="Public feeds"
      note="Open sources that are prepared, so a developer can connect them. CityGap never calls one on its own."
    >
      <Columns>
        {FEEDS.map(({ id, label, publisher, table, gives, lacks, tested, documentation, licence }) => (
          <Column key={id} title={label} note={publisher}>
            <Fact term={`Fills ${SCHEMAS[table].label.toLowerCase()}`}>{gives}</Fact>
            <Fact term="Does not have">{lacks}</Fact>
            <Fact term="Not connected yet">{tested}</Fact>
            <Fact term="Terms">
              {licence.attribution}
              <span className="mt-1 flex gap-4">
                <ExternalLink href={licence.url}>License</ExternalLink>
                <ExternalLink href={documentation}>Documentation</ExternalLink>
              </span>
            </Fact>
          </Column>
        ))}
      </Columns>
    </DataSection>
  );
}

function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} rel="noreferrer" target="_blank" className={LINK}>
      {children}
    </a>
  );
}
