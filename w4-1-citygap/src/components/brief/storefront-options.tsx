"use client";

import { useMemo } from "react";
import type { CityModel } from "@/lib/engine";
import { useUiStore } from "@/lib/state";
import type { Vacancy } from "@/lib/types";

interface Group {
  label: string;
  vacancies: Vacancy[];
}

const collator = new Intl.Collator("en-CA", { numeric: true });

/** Every storefront for a select, the shortlist first and then district by district. */
export function StorefrontOptions({ model }: { model: CityModel }) {
  const shortlist = useUiStore((state) => state.shortlist);
  const groups = useMemo(() => {
    const saved = shortlist.flatMap((id) => model.vacancyById.get(id) ?? []);
    const districts = new Map<string, Vacancy[]>();
    for (const vacancy of model.dataset.vacancies) {
      const district = model.neighborhoodById.get(vacancy.neighborhoodId)?.district ?? "Elsewhere";
      districts.set(district, [...(districts.get(district) ?? []), vacancy]);
    }
    const byDistrict = [...districts]
      .sort(([a], [b]) => collator.compare(a, b))
      .map(([label, vacancies]): Group => ({
        label,
        vacancies: vacancies.sort((a, b) => collator.compare(a.address, b.address)),
      }));
    return saved.length > 0
      ? [{ label: "Shortlist", vacancies: saved }, ...byDistrict]
      : byDistrict;
  }, [model, shortlist]);
  return groups.map((group) => (
    <optgroup key={group.label} label={group.label}>
      {group.vacancies.map((vacancy) => (
        <option key={vacancy.id} value={vacancy.id}>
          {vacancy.address}, {model.neighborhoodById.get(vacancy.neighborhoodId)?.name}
        </option>
      ))}
    </optgroup>
  ));
}
