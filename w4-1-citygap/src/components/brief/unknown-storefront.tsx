"use client";

import { useRouter } from "next/navigation";
import { ButtonLink, Select } from "@/components/ui";
import type { CityModel } from "@/lib/engine";
import { StorefrontOptions } from "./storefront-options";

/** For a link to a storefront that this dataset does not have. */
export function UnknownStorefront({ model, vacancyId }: { model: CityModel; vacancyId: string }) {
  const router = useRouter();
  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-start gap-5 p-6 pt-16">
      <div className="flex flex-col gap-2">
        <h1 className="text-heading">This dataset has no such storefront</h1>
        <p className="text-body text-ink-2">
          Nothing in the {model.dataset.city} dataset has the id{" "}
          <span className="font-medium wrap-anywhere text-ink">{vacancyId}</span>. The link may be
          for another dataset, or the storefront may have been replaced by an import.
        </p>
      </div>
      <Select
        label="Open another storefront"
        value=""
        className="w-full"
        onChange={(event) => router.push(`/brief/${encodeURIComponent(event.target.value)}`)}
      >
        <option value="" disabled>
          Choose an address
        </option>
        <StorefrontOptions model={model} />
      </Select>
      <div className="flex flex-wrap gap-2">
        <ButtonLink href="/">Open the map</ButtonLink>
        <ButtonLink href="/leaderboard">See the leaderboard</ButtonLink>
      </div>
    </div>
  );
}
