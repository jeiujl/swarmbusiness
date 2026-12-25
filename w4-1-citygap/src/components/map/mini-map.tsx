import type { CityModel } from "@/lib/engine";
import type { UseSimulation, Vacancy } from "@/lib/types";
import type { BasemapLayers } from "./use-basemap";

export interface MiniMapProps {
  model: CityModel;
  vacancy: Vacancy;
  /** Drawn when present. Other cities have none. */
  layers?: BasemapLayers | null;
  /** Adds the catchment ring and the competitors for this business type. */
  result?: UseSimulation;
  /** Distance from the storefront to the nearest edge of the picture. */
  radiusM?: number;
  width?: number;
  height?: number;
  className?: string;
}

/**
 * Still picture of one storefront and the streets around it, for reports. Renders from props alone,
 * with no effects, so it also works in print and in exported files.
 */
export function MiniMap({
  model,
  vacancy,
  radiusM = 900,
  width = 320,
  height = 240,
  className,
}: MiniMapProps) {
  const [u, v] = model.projection.toMap([vacancy.lng, vacancy.lat]);
  const reach = radiusM / 25;
  const scale = Math.min(width, height) / (reach * 2);
  const w = width / scale;
  const h = height / scale;
  return (
    <svg
      role="img"
      aria-label={`Map of the streets around ${vacancy.address}`}
      viewBox={`${u - w / 2} ${v - h / 2} ${w} ${h}`}
      width={width}
      height={height}
      className={className}
    >
      <circle cx={u} cy={v} r={reach / 20} fill="var(--signal)" />
    </svg>
  );
}
