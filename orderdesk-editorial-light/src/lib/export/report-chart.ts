import { ticksFor } from "@/components/charts/scale";
import type { Chart } from "@/lib/export/report-model";

/** A column chart as shares of its height, so that the page and the PDF draw the same one at any size. */
export interface DrawnChart {
  /** Lines across, from the baseline up. Only the baseline, without a name, when every column wears its value. */
  ticks: { at: number; label: string }[];
  columns: {
    height: number;
    /** Its value, in full. */
    text: string;
    /** Under it, or null where there is no room for every name. */
    short: string | null;
    long: string;
    /** Wears its value: every column, or only the tallest. */
    labelled: boolean;
  }[];
  /** What it shows, for someone who cannot see it. */
  summary: string;
}

/** Names under the columns before they get in each other's way on paper. */
const NAMES = 14;

export function drawChart({ name, points, format, tick = format, labelled = false }: Chart): DrawnChart {
  const values = points.map(({ value }) => value);
  const highest = Math.max(0, ...values);
  const scale = ticksFor(0, highest);
  const top = scale[scale.length - 1];
  const every = Math.ceil(points.length / NAMES);
  const peak = values.indexOf(highest);
  return {
    ticks: labelled ? [{ at: 0, label: "" }] : scale.map((value) => ({ at: value / top, label: tick(value) })),
    columns: points.map(({ short, long, value }, i) => ({
      height: value / top,
      text: format(value),
      short: i % every === 0 ? short : null,
      long,
      labelled: value > 0 && (labelled || i === peak),
    })),
    summary:
      highest > 0
        ? `Column chart. ${name}: the most was ${format(highest)}, ${points[peak].long}.`
        : `Column chart. ${name}: none.`,
  };
}
