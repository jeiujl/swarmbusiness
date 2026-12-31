"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { announce, Popover, SearchList } from "@/components/ui";
import { TIER_LABEL } from "@/data/categories";
import { pricingLabel } from "@/lib/labels";
import { searchAccounts } from "@/lib/search";
import { useBook, useDesk } from "@/lib/store";
import type { Customer } from "@/lib/types";

/** null stands for a sale to nobody we know. */
type Choice = Customer | null;

function Picker({ docId, current, onDone }: { docId: string; current: Choice; onDone: () => void }) {
  const book = useBook();
  const [query, setQuery] = useState("");
  const found: Choice[] = query.trim() ? searchAccounts(book, query) : [];
  const choices = query.trim() ? found : [...(current ? [current] : []), null];

  return (
    <SearchList
      label="Account"
      placeholder="Name, contact, town or email"
      query={query}
      onQuery={setQuery}
      items={choices}
      itemKey={(choice) => choice?.id ?? "none"}
      isCurrent={(choice) => choice?.id === current?.id}
      onPick={(choice) => {
        useDesk.getState().setCustomer(docId, choice?.id ?? null);
        announce(choice ? `Priced for ${choice.name}` : `No account. ${pricingLabel(null)}`);
        onDone();
      }}
      empty="No account by that name. Try the town or the contact."
    >
      {(choice) =>
        choice ? (
          <>
            <span className="block font-medium">{choice.name}</span>
            <span className="block text-small text-ink-2">
              {TIER_LABEL[choice.tier]}, {choice.terms}, {choice.address.at(-1)}
            </span>
          </>
        ) : (
          <>
            <span className="block font-medium">No account</span>
            <span className="block text-small text-ink-2">{pricingLabel(null)}</span>
          </>
        )
      }
    </SearchList>
  );
}

export function AccountPicker({ docId, customer }: { docId: string; customer: Choice }) {
  return (
    <Popover
      label={customer ? "Change the account" : "Choose the account"}
      align="end"
      size="sm"
      variant={customer ? "quiet" : "secondary"}
      trigger={
        <>
          {customer ? "Change account" : "Choose the account"}
          <ChevronDown aria-hidden="true" className="size-3.5" />
        </>
      }
      panelClassName="w-96"
    >
      {(close) => <Picker docId={docId} current={customer} onDone={close} />}
    </Popover>
  );
}
