"use client";

import { useEffect, useRef } from "react";
import { DatasetError } from "@/components/brief/dataset-error";
import { moveTo } from "@/components/ui";
import { datasetInShort } from "@/lib/data/provenance";
import { useCityModel, useDataStore } from "@/lib/state";
import { FeedSection } from "./feed-section";
import { ImportSection } from "./import-section";
import { ProvenanceSection } from "./provenance-section";
import { SchemaSection } from "./schema-section";
import { DataSection } from "./section";
import { TableLedger } from "./table-ledger";

/** What the figures rest on, and how to replace it with your own. */
export function DataScreen() {
  const model = useCityModel();
  const error = useDataStore((state) => state.error);
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef<string>(undefined);
  /* Every import has its own time, and there is one demo. */
  const version = model ? (model.dataset.source.importedAt ?? "demo") : undefined;

  useEffect(() => {
    if (version && shown.current && version !== shown.current) moveTo(heading.current);
    if (version) shown.current = version;
  }, [version]);

  if (error) return <DatasetError title="The dataset could not be loaded" message={error} />;
  return (
    <>
      <header className="px-4 pt-5 pb-6 xl:px-6 xl:pt-6 xl:pb-7">
        <h1 ref={heading} tabIndex={-1} className="scroll-mt-20 text-heading outline-none xl:text-display">
          Data
        </h1>
        <p className="mt-1.5 max-w-180 text-body sm:text-lead">
          {model ? datasetInShort(model.dataset) : "Loading the dataset"}
        </p>
      </header>
      <DataSection
        title="In use now"
        note="Every screen, brief and export reads these four tables."
      >
        <TableLedger model={model} />
      </DataSection>
      {model ? <ImportSection key={version} dataset={model.dataset} /> : null}
      <SchemaSection />
      <ProvenanceSection />
      <FeedSection />
    </>
  );
}
