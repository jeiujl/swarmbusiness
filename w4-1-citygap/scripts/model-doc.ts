import { CONDITION_LABELS, FRONTAGE_LABELS, USES, VIABILITY_LABELS } from "../src/lib/catalog";
import { explainUse, simulateVacancy, type CityModel } from "../src/lib/engine";
import * as format from "../src/lib/format";
import type { ExplainInput, ExplainStep, ExplainTable, UseId, UseSimulation, Vacancy } from "../src/lib/types";

/**
 * The worked example in docs/MODEL.md. It is written from the steps the app shows, so the document
 * and the screen can never quote different figures.
 */
export const MODEL_DOC = new URL("../docs/MODEL.md", import.meta.url);

const EXAMPLE: { vacancyId: string; use: UseId } = { vacancyId: "2950-dundas-st-w", use: "grocery" };

const START = "<!-- Worked example. Written by `npm run calibrate -- --write-docs`, so do not edit it here. -->";
const END = "<!-- End of the worked example. -->";

/** The document with its worked example redone for this model. */
export function withWorkedExample(doc: string, model: CityModel): string {
  const start = doc.indexOf(START);
  const end = doc.indexOf(END);
  if (start < 0 || end < start) {
    throw new Error("docs/MODEL.md has lost the comments that mark its worked example.");
  }
  return `${doc.slice(0, start + START.length)}\n\n${workedExample(model)}\n\n${doc.slice(end)}`;
}

function workedExample(model: CityModel): string {
  const vacancy = model.vacancyById.get(EXAMPLE.vacancyId);
  if (!vacancy) throw new Error(`The dataset has no storefront "${EXAMPLE.vacancyId}".`);
  const { uses, verdict } = simulateVacancy(model, vacancy.id);
  const result = uses.find(({ use }) => use === EXAMPLE.use);
  if (!result) throw new Error(`Nothing was simulated for "${EXAMPLE.use}".`);
  const steps = explainUse(model, vacancy, result);
  return [
    `The example is **${format.address(vacancy)}**, the storefront the README suggests trying first. The demo data says this about it:`,
    facts(model, vacancy),
    "The app gives this verdict:",
    `> **${verdict.headline}** ${verdict.body}`,
    "These are all seven business types, best first:",
    comparison(uses),
    `The steps for ${USES[result.use].phrase} follow, as they appear under "How this was calculated". Figures are rounded for reading, so a sum redone by hand can differ in the last digits.`,
    ...steps.flatMap((step, i) => section(step, i, steps)),
  ]
    .join("\n\n")
    .replaceAll("\u00a0", " ");
}

function facts(model: CityModel, vacancy: Vacancy): string {
  const { nearestTransit: stop } = vacancy;
  return table(
    ["Fact", "Value"],
    [
      ["Neighborhood", model.neighborhoodById.get(vacancy.neighborhoodId)?.name ?? vacancy.neighborhoodId],
      ["Size", format.sqft(vacancy.sqft)],
      ["Asking rent per sq ft", format.moneyPsf(vacancy.askingRentPsf)],
      ["Additional rent per sq ft", format.moneyPsf(vacancy.additionalRentPsf)],
      ["Frontage", FRONTAGE_LABELS[vacancy.frontageType]],
      ["Condition", CONDITION_LABELS[vacancy.condition]],
      ["Vacant", format.days(vacancy.daysVacant)],
      ["Closest stop", `${stop.name}, ${format.distance(stop.distanceM)} away, ${format.integer(stop.dailyRiders)} riders a day`],
    ],
    () => false,
  );
}

function comparison(uses: UseSimulation[]): string {
  return table(
    ["Business type", "Result", "Visits a day", "Unmet spending won", "Sales a year", "Payback, months", "Rent uplift"],
    uses.map(({ use, viability, footTraffic, capture, revenue, economics, uplift }) => [
      USES[use].label,
      VIABILITY_LABELS[viability],
      ...(viability === "blocked"
        ? ["", "", "", "", ""]
        : [
            format.integer(footTraffic.total),
            format.money(capture.unmetCaptured),
            format.moneyRange(revenue.low, revenue.high),
            format.paybackMonths(economics.paybackMonths),
            uplift.supportableRentPsf > 0 ? format.percentChange(uplift.rentUplift) : "No rent",
          ]),
    ]),
    (column) => column >= 2,
  );
}

function section(step: ExplainStep, i: number, steps: ExplainStep[]): string[] {
  const { title, formula, inputs, table: rows, lines = [] } = step;
  return [
    `### ${i + 1}. ${title}`,
    formula,
    table(
      ["Input", "Value", "From"],
      inputs.map((input) => [
        withNote(input.label, input.note),
        format.explained(input),
        sourceOf(input, steps),
      ]),
      (column) => column === 1,
    ),
    ...(rows ? [breakdown(rows)] : []),
    ...(lines.length > 0
      ? [
          table(
            ["Figure", "Sum", "Answer"],
            lines.map(({ label, worked, value, unit }) => [label, worked, `**${format.quantity(value, unit)}**`]),
            (column) => column === 2,
          ),
        ]
      : []),
  ];
}

function sourceOf({ source, step }: ExplainInput, steps: ExplainStep[]): string {
  if (source === "dataset") return "Data";
  if (source === "assumption") return "Assumption";
  return `Step ${steps.findIndex(({ id }) => id === step) + 1}`;
}

function breakdown({ rowHeading, columns, rows, total }: ExplainTable): string {
  const last = columns.length - 1;
  return table(
    [rowHeading, ...columns.map(({ label }) => label)],
    [
      ...rows.map(({ label, detail, values }) => [
        withNote(label, detail),
        ...values.map((value, i) => (value === null ? "" : format.quantity(value, columns[i].unit))),
      ]),
      [
        `**${total.label}**`,
        ...columns.map(({ unit }, i) => (i === last ? `**${format.quantity(total.value, unit)}**` : "")),
      ],
    ],
    (column) => column >= 1,
  );
}

/** The app puts these notes on a line of their own too. */
function withNote(label: string, note?: string): string {
  return note ? `${label}<br>${note}` : label;
}

/** A Markdown table. Columns of figures line up on the right. */
function table(headings: string[], rows: string[][], holdsFigures: (column: number) => boolean): string {
  const line = (cells: string[]) => `| ${cells.join(" | ")} |`;
  const rule = headings.map((_, i) => (holdsFigures(i) ? "---:" : "---"));
  return [line(headings), line(rule), ...rows.map(line)].join("\n");
}
