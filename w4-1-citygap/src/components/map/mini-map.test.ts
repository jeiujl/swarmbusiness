import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { buildCityModel, simulateVacancy, type CityModel } from "@/lib/engine";
import { loadBasemap } from "@/lib/data";
import * as format from "@/lib/format";
import { projectionFor, resolveGeometry } from "@/lib/geo";
import type { Dataset } from "@/lib/types";
import { loadDemoFromDisk } from "../../../scripts/load-demo";
import { MiniMap, type MiniMapProps } from "./mini-map";

const { dataset, geometry } = loadDemoFromDisk();
const toronto = buildCityModel(dataset, geometry);
const layers = await loadBasemap();

/** One neighborhood and its storefronts, moved to a city without a basemap. */
function elsewhere(neighborhoodId: string): CityModel {
  const move = <T extends { lng: number; lat: number }>(place: T): T => ({
    ...place,
    lng: place.lng - 34.7,
    lat: place.lat + 7.4,
  });
  const moved: Dataset = {
    ...dataset,
    city: "Calgary",
    neighborhoods: dataset.neighborhoods
      .filter(({ id }) => id === neighborhoodId)
      .map((area) => ({ ...area, centroid: [area.centroid[0] - 34.7, area.centroid[1] + 7.4] })),
    businesses: dataset.businesses
      .filter((item) => item.neighborhoodId === neighborhoodId)
      .map(move),
    vacancies: dataset.vacancies.filter((item) => item.neighborhoodId === neighborhoodId).map(move),
  };
  const projection = projectionFor(moved.neighborhoods.map(({ centroid }) => centroid));
  return buildCityModel(moved, resolveGeometry(moved.neighborhoods, geometry, projection));
}

function draw(model: CityModel, props: Partial<MiniMapProps> = {}) {
  const vacancy = model.vacancyById.get("2950-dundas-st-w")!;
  return renderToStaticMarkup(createElement(MiniMap, { model, vacancy, layers, ...props }));
}

describe("MiniMap", () => {
  it("draws the catchment, its distances and the closest competitors", () => {
    const { uses } = simulateVacancy(toronto, "2950-dundas-st-w");
    const result = uses.find(({ use }) => use === "grocery")!;
    const svg = draw(toronto, { result, radiusM: result.catchment.maxDistanceM * 1.1 });
    expect(svg).toContain(">2950 Dundas St W<");
    expect(svg).toContain(`>${format.distance(result.catchment.halfDistanceM)}<`);
    expect(svg).toContain(`>${format.distance(result.catchment.maxDistanceM)}<`);
    expect(svg).toContain(`>${result.competitors[0].name}<`);
  });

  it("draws Toronto's streets under Toronto only", () => {
    expect(draw(toronto)).toContain("--line-arterial");
    const other = draw(elsewhere("the-junction"));
    expect(other).toContain(">2950 Dundas St W<");
    expect(other).not.toContain("--line-arterial");
    expect(other).not.toContain("--line-transit");
  });
});
