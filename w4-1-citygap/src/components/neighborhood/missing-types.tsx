"use client";

import { useState } from "react";
import { PanelSection, TextButton, UseIcon } from "@/components/ui";
import { USES } from "@/lib/catalog";
import { MOST_STORES_NAMED } from "@/lib/engine";
import * as format from "@/lib/format";
import { useUiStore } from "@/lib/state";
import type { MissingBusiness, UseId, Vacancy } from "@/lib/types";
import { bestStorefrontFor, type Storefront } from "./storefronts";

const SHOWN = 3;

/** What this place is short of, why, and which vacant storefront could take it. */
export function MissingTypes({
  missing,
  storefronts,
}: {
  missing: MissingBusiness[];
  storefronts: Storefront[];
}) {
  const [all, setAll] = useState(false);
  const visible = all ? missing : missing.slice(0, SHOWN);
  const hidden = missing.length - visible.length;
  return (
    <PanelSection title="Missing here">
      {missing.length > 0 ? (
        <ol className="mt-1">
          {visible.map((business) => (
            <li key={business.use} className="border-b border-rule-soft py-3 last:border-0 last:pb-0">
              <Shortage business={business} storefronts={storefronts} />
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-1 text-body text-ink-2">
          No business type we test has enough spending left over here to fill even its smallest store.
          Try a neighborhood with a higher opportunity score.
        </p>
      )}
      {hidden > 0 ? (
        <TextButton onClick={() => setAll(true)} className="mt-3 text-caption font-medium">
          Show {hidden} more
        </TextButton>
      ) : null}
    </PanelSection>
  );
}

function Shortage({
  business: { use, stores, reason },
  storefronts,
}: {
  business: MissingBusiness;
  storefronts: Storefront[];
}) {
  return (
    <>
      <div className="flex items-center gap-2.5">
        <UseIcon use={use} size={17} />
        <h4 className="flex-1 text-body font-medium">{USES[use].label}</h4>
        <span className="text-body text-ink-2">
          {stores > 0 ? (
            <>
              Room for{" "}
              <span className="figure text-ink">
                {stores > MOST_STORES_NAMED ? `${MOST_STORES_NAMED}+` : format.integer(stores)}
              </span>
            </>
          ) : (
            "Room for a small one"
          )}
        </span>
      </div>
      <p className="mt-0.5 pl-6.75 text-body text-ink-2">
        {reason} <Place use={use} storefronts={storefronts} />
      </p>
    </>
  );
}

/** The best vacant storefront for a business type, or what is wrong with those there are. */
function Place({ use, storefronts }: { use: UseId; storefronts: Storefront[] }) {
  const vacancy = bestStorefrontFor(use, storefronts);
  if (vacancy) return <TryIt use={use} vacancy={vacancy} />;
  if (storefronts.length === 0) return null;
  const results = storefronts.flatMap(({ simulation }) => simulation.uses);
  return results.some((result) => result.use === use && result.viability === "weak")
    ? "No vacant storefront here works for one at its asking rent."
    : "No vacant storefront here has the size and zoning for one.";
}

/** Opens the storefront that suits this business type best, with that type in focus. */
function TryIt({ use, vacancy }: { use: UseId; vacancy: Vacancy }) {
  const selectVacancy = useUiStore((state) => state.selectVacancy);
  const setActiveUse = useUiStore((state) => state.setActiveUse);
  return (
    <TextButton
      onClick={() => {
        selectVacancy(vacancy.id, vacancy.neighborhoodId);
        setActiveUse(use);
      }}
      className="font-medium text-ink"
    >
      Try it at {format.address(vacancy)}
    </TextButton>
  );
}
