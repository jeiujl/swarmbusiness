"use client";

import { useState } from "react";
import { Trigger, triggerClass } from "@/components/filters/filter-button";
import { Popover, SearchList } from "@/components/ui";
import { plural } from "@/lib/format";

export interface AccountChoice {
  value: string;
  label: string;
  /** Quotes for it, with everything else as it is. */
  quotes: number;
}

/**
 * The account filter: like the other filters, with a search field, because a
 * desk has hundreds of accounts. The first choice is the one that names none.
 */
export function AccountFilter({
  accounts,
  value,
  onChange,
  setting,
}: {
  accounts: AccountChoice[];
  value: string;
  onChange: (value: string) => void;
  /** Name of the account on show, where there always is one. */
  setting?: string;
}) {
  const chosen = accounts.find((account) => account.value === value)?.label ?? value;
  return (
    <Popover
      label="Account"
      bare
      className={triggerClass(!setting && value !== "")}
      trigger={<Trigger label="Account" chosen={setting ?? (value ? chosen : null)} />}
    >
      {(close) => (
        <Choices
          accounts={accounts}
          value={value}
          onPick={(picked) => {
            onChange(picked);
            close();
          }}
        />
      )}
    </Popover>
  );
}

function Choices({
  accounts,
  value,
  onPick,
}: {
  accounts: AccountChoice[];
  value: string;
  onPick: (value: string) => void;
}) {
  const [query, setQuery] = useState("");
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const [all, ...named] = accounts;
  const found = named.filter(({ label }) => words.every((word) => label.toLowerCase().includes(word)));
  return (
    <SearchList
      label="Account"
      placeholder="Search accounts"
      query={query}
      onQuery={setQuery}
      items={words.length === 0 ? [all, ...found] : found}
      itemKey={(account) => account.value}
      isCurrent={(account) => account.value === value}
      onPick={(account) => onPick(account.value)}
      empty="No account by that name has a quote or a request."
    >
      {(account) => (
        <span className="flex items-baseline justify-between gap-4">
          <span className={account.value === value ? "min-w-0 font-medium" : "min-w-0"}>{account.label}</span>
          <span className="shrink-0 text-small text-ink-3">{plural(account.quotes, "quote")}</span>
        </span>
      )}
    </SearchList>
  );
}
