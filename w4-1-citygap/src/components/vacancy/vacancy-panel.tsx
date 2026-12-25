"use client";

import type { CityModel } from "@/lib/engine";
import { useSimulation } from "@/lib/state";
import type { Vacancy } from "@/lib/types";

export function VacancyPanel({ vacancy }: { model: CityModel; vacancy: Vacancy }) {
  const simulation = useSimulation(vacancy.id);
  return (
    <section className="p-5">
      <h2 className="text-heading">{vacancy.address}</h2>
      <p className="mt-2">{simulation?.verdict.headline}</p>
      <p className="mt-1 text-ink-2">{simulation?.verdict.body}</p>
    </section>
  );
}
