import { DEFAULT_BRAND } from "@/data/company";
import { longDate, moneyWhole } from "@/lib/format";
import {
  breakEven,
  calculate,
  JUDGED,
  rounded,
  sensitivity,
  type FieldId,
  type RoiInputs,
} from "@/lib/roi";
import { FIELD_GROUPS, FIELDS, fieldValue, requestsADay } from "@/lib/roi-fields";
import { fromSample, SOURCE_LABEL, type Source } from "@/lib/roi-sources";
import { booksCheck, NOT_COUNTED, plainText, priceView, workings } from "@/lib/roi-workings";

/**
 * The business case as plain text and numbers. The PDF and the web page are two
 * drawings of this one description, so they always say the same.
 */

/** Rows in the chart. The other numbers move the total too little to read. */
export const SWINGS_SHOWN = 6;
/** A longer name stands at the head of the page and would only trip up the sentence under it. */
const NAME_IN_A_SENTENCE = 45;

const hundred = (value: number) => moneyWhole(Math.round(value / 100) * 100);
/** A quarter up or down, or a break-even, at the precision the field has. */
export const nearly = (id: FieldId, value: number) =>
  fieldValue(id, Number(value.toFixed(FIELDS[id].decimals)));

const SAMPLE_DESK = `Sample desk: the quotes of ${DEFAULT_BRAND.name}, the made-up company in the demonstration. Put in your own.`;

export interface SwingRow {
  id: FieldId;
  label: string;
  /** "30 to 50" */
  moved: string;
  lower: number;
  higher: number;
  /** "$81,000 to $135,000" */
  range: string;
}

export const swingRows = (inputs: RoiInputs): SwingRow[] =>
  sensitivity(inputs)
    .slice(0, SWINGS_SHOWN)
    .map(({ id, from, to, lower, higher }) => ({
      id,
      label: FIELDS[id].label,
      moved: `${nearly(id, from)} to ${nearly(id, to)}`,
      lower,
      higher,
      range: `${hundred(Math.min(lower, higher))} to ${hundred(Math.max(lower, higher))}`,
    }));

export interface BreakEvens {
  rows: { id: FieldId; label: string; entered: string; at: string }[];
  /** Numbers that could come to nothing without the year failing to pay. */
  never: FieldId[];
}

/** How bad each number could get, alone. null without a price, or when it does not pay as it stands. */
export function breakEvens(inputs: RoiInputs): BreakEvens | null {
  const price = priceView(inputs);
  if (!price.entered || !price.pays) return null;
  const all = JUDGED.map((id) => ({ id, label: FIELDS[id].label, at: breakEven(inputs, id) }));
  return {
    rows: all.flatMap(({ id, label, at }) =>
      at == null ? [] : [{ id, label, entered: fieldValue(id, inputs[id]), at: nearly(id, at) }],
    ),
    never: all.filter(({ at }) => at == null).map(({ id }) => id),
  };
}

export interface BusinessCase {
  title: string;
  company: string;
  date: string;
  /** Two or three figures that answer the question. */
  figures: { label: string; value: string; note: string }[];
  opening: string;
  parts: { title: string; claim: string; value: string; steps: { of: string; gives: string }[] }[];
  /** The foot of the statement: total, then the price and what is left once there is one. */
  foot: { label: string; value: string }[];
  priceWords: string;
  check: string;
  /** breaks is where the year stops paying with only that number changed. null without a price that pays. */
  assumptions: { label: string; value: string; breaks: string | null; from: string; note: string }[];
  swings: SwingRow[];
  total: number;
  notCounted: { smaller: string[]; bigger: string[] };
  sources: { label: string; url: string }[];
  /** What "Sample desk" means, when any number came from it. */
  sample: string | null;
  /** "7 of the 12 numbers are still from the sample desk", for the first page. null when none is. */
  stillSample: string | null;
  /** The calculator with these numbers in it. null when nobody else could open it. */
  link: string | null;
}

export function businessCase({
  inputs,
  sources,
  isEdited,
  company,
  date,
  link,
}: {
  inputs: RoiInputs;
  sources: Record<FieldId, Source>;
  isEdited: (id: FieldId) => boolean;
  company: string;
  date: Date;
  link: string | null;
}): BusinessCase {
  const shown = rounded(calculate(inputs));
  const total = moneyWhole(shown.total);
  const price = priceView(inputs);
  const parts = workings(inputs);
  const name = company.trim();
  const fields = FIELD_GROUPS.flatMap((group) => group.fields);
  const spare = breakEvens(inputs);
  const samples = fromSample(sources, isEdited);
  const breaksAt = (id: FieldId) =>
    spare ? (spare.rows.find((row) => row.id === id)?.at ?? (spare.never.includes(id) ? "Pays anyway" : "")) : null;
  const cited = fields.flatMap((id) => (isEdited(id) ? [] : (sources[id].cite ?? [])));

  return {
    title: "Business case",
    company: name,
    date: longDate(date),
    figures: [
      {
        label: "Worth a year",
        value: total,
        note: inputs.cautious ? "On the cautious setting" : "Before the price of OrderDesk",
      },
      ...(price.entered
        ? [
            { label: "OrderDesk a year", value: price.yearly, note: `${price.monthly} a month` },
            {
              label: price.pays ? "Left over" : "Short by",
              value: price.net,
              note: price.pays ? "A full year, setting up not counted" : "It does not pay at this price",
            },
          ]
        : price.most
          ? [
              { label: "Pays for itself under", value: price.most, note: "A month, if all of it comes true" },
              ...(price.onHours
                ? [{ label: "On the hours alone", value: price.onHours, note: "A month, counting nothing else" }]
                : []),
            ]
          : [{ label: "Pays for itself", value: "At no price", note: "On these numbers" }]),
    ],
    opening: `At ${requestsADay(inputs.requestsPerDay)}, quoting on OrderDesk would be worth about ${total} a year to ${name && name.length <= NAME_IN_A_SENTENCE ? name : "you"}. It is the sum of three parts: time your people get back, orders you now lose to whoever answers first, and margin given away under your own floor. No dollar is in two of them.`,
    parts: parts.map(({ title, claim, value, steps }) => ({
      title,
      claim,
      value: moneyWhole(value),
      steps: steps.map(({ of, gives }) => ({ of: plainText(of), gives })),
    })),
    foot: [
      { label: "Worth a year", value: total },
      ...(price.entered
        ? [
            { label: `OrderDesk, ${price.monthly} a month`, value: `−${price.yearly}` },
            { label: price.pays ? "Left over" : "Short by", value: price.net },
          ]
        : []),
    ],
    priceWords: price.words,
    check: booksCheck(inputs),
    assumptions: fields.map((id) => ({
      label: FIELDS[id].label,
      value: fieldValue(id, inputs[id]),
      breaks: breaksAt(id),
      from: SOURCE_LABEL[isEdited(id) ? "yours" : sources[id].kind],
      note: isEdited(id) ? "Entered in the calculator." : sources[id].note,
    })),
    swings: swingRows(inputs),
    total: shown.total,
    notCounted: {
      smaller: NOT_COUNTED.filter(({ effect }) => effect === "down").map(({ text }) => text),
      bigger: NOT_COUNTED.filter(({ effect }) => effect === "up").map(({ text }) => text),
    },
    sources: [...new Set(cited)].map(({ label, url }) => ({ label, url })),
    sample: samples > 0 ? SAMPLE_DESK : null,
    stillSample:
      samples > 0
        ? `${samples} of the ${fields.length} numbers ${samples === 1 ? "is" : "are"} still from the sample desk.`
        : null,
    link,
  };
}
