import { existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { RFQS } from "@/data/rfqs";
import { DEMO_BOOK, indexBook } from "@/lib/book";
import { rfqToDoc } from "@/lib/documents";
import { runEngine } from "@/lib/engine";
import { plural, weekdayDate } from "@/lib/format";
import type { Candidate, OrderLine } from "@/lib/types";
import { HELD_OUT, type HeldOutRequest } from "../tests/fixtures/held-out";
import {
  confidentlyWrong,
  HEADER_FIELDS,
  meets,
  scoreCase,
  share,
  silentMistakes,
  summarise,
  TARGETS,
  type Case,
  type CaseScore,
  type HeaderField,
  type LineScore,
  type Ratio,
  type Summary,
} from "./eval/score";

/**
 * Scores the engine against requests whose right answers were written by hand.
 *
 *   npm run eval                       a row per request, then totals
 *   npm run eval -- --failures         also every miss: the words, what was right, what came back
 *   npm run eval -- --only=RFQ-2041    some requests, separated by commas
 *   npm run eval -- --json             everything, for machines
 *   npm run eval -- --ci               exits 1 when the demo requests miss a target
 *   npm run eval -- --now=2027-01-12T10:30   what "today" is; dates in the text depend on it
 *   npm run eval -- --show-held-out    the practice requests in detail
 *   npm run eval -- --show-blind       the blind set in detail. Not for whoever tunes the engine.
 */
const flags = new Map(
  process.argv.slice(2).map((arg) => {
    const [name, ...value] = arg.replace(/^--/, "").split("=");
    return [name, value.join("=")] as const;
  }),
);
const KNOWN = ["failures", "only", "json", "ci", "now", "show-held-out", "show-blind"];
const unknown = [...flags.keys()].filter((name) => !KNOWN.includes(name));
if (unknown.length > 0) {
  console.error(`Unknown option --${unknown[0]}. Options: ${KNOWN.map((k) => `--${k}`).join(", ")}`);
  process.exit(2);
}

/** A working Tuesday, so the scores do not depend on the day they are taken. */
const NOW = new Date(flags.get("now") || "2027-01-12T10:30");
const only = flags.get("only")?.split(",");

/* ------------------------------------------------------------------ */
/* The sets                                                            */
/* ------------------------------------------------------------------ */

const seeded: Case[] = RFQS.map((rfq) => {
  const doc = rfqToDoc(rfq, NOW);
  return {
    id: rfq.id,
    kind: rfq.attachment?.kind ?? rfq.channel,
    input: { text: doc.text, from: doc.from, subject: doc.title, receivedAt: doc.receivedAt },
    customerId: rfq.customerId,
    expected: rfq.expected,
  };
});

const toCase = (request: HeldOutRequest): Case => ({
  id: request.id,
  kind: request.channel,
  input: {
    text: request.body,
    from: request.from,
    subject: request.subject,
    receivedAt: new Date(request.received).toISOString(),
  },
  customerId: request.customerId,
  expected: request.expected,
});

const heldOut: Case[] = HELD_OUT.map(toCase);

/** Requests by somebody who has never seen the engine: `export const BLIND: HeldOutRequest[]`. Not everybody has the file. */
async function blindSet(): Promise<Case[]> {
  const file = path.join(process.cwd(), "tests/fixtures/blind.ts");
  if (!existsSync(file)) return [];
  const { BLIND } = (await import(pathToFileURL(file).href)) as { BLIND?: HeldOutRequest[] };
  if (!BLIND) throw new Error("tests/fixtures/blind.ts has no BLIND in it");
  return BLIND.map(toCase);
}

/* ------------------------------------------------------------------ */
/* Running                                                             */
/* ------------------------------------------------------------------ */

const median = (values: number[]) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

function timed<T>(run: () => T): [result: T, ms: number] {
  const start = performance.now();
  const result = run();
  return [result, performance.now() - start];
}

/** The first run on a fresh book builds the index. Taken before anything has warmed up. */
const [, indexMs] = timed(() =>
  runEngine(
    { text: "", receivedAt: NOW.toISOString() },
    indexBook({ version: "timing", skus: DEMO_BOOK.skus, customers: DEMO_BOOK.customers, ours: DEMO_BOOK.ours }),
  ),
);

const RUNS = 5;

function score(cases: Case[]): CaseScore[] {
  return cases.map((c) => {
    const runs = Array.from({ length: RUNS }, () => timed(() => runEngine(c.input, DEMO_BOOK)));
    return scoreCase(c, runs[0][0], median(runs.map(([, ms]) => ms)), DEMO_BOOK);
  });
}

/** 60,000 characters that look like parts and mean nothing. Always the same ones. */
function junk(): string {
  let seed = 7;
  const next = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  const alphabet = "ABCDEFGHIKLMNOQRSTX0123456789     --//.,#\"\n";
  return Array.from({ length: 60_000 }, () => alphabet[next(alphabet.length)]).join("");
}

/* ------------------------------------------------------------------ */
/* Printing                                                            */
/* ------------------------------------------------------------------ */

const out: string[] = [];
const say = (line = "") => void out.push(line);

/** Columns padded to the widest cell. Everything but the first two is right aligned. */
function table(rows: string[][]) {
  const widths = rows[0].map((_, i) => Math.max(...rows.map((row) => (row[i] ?? "").length)));
  for (const row of rows) {
    say(row.map((cell, i) => (i < 2 ? cell.padEnd(widths[i]) : cell.padStart(widths[i]))).join("  ").trimEnd());
  }
}

const pct = (ratio: Ratio) => (ratio.of > 0 ? `${(share(ratio) * 100).toFixed(1)}%` : "");
const of = ({ right, of: total }: Ratio) => (total > 0 ? `${right} of ${total}` : "none");

const FIELD_LABEL: Record<HeaderField, string> = {
  account: "Account",
  po: "PO",
  rush: "Rush",
  needBy: "Need by",
  noSubs: "No subs",
};

/** ok, wrong, or a dash when there was nothing to read and nothing was invented. */
function headerCell({ want, got, right }: CaseScore["header"][HeaderField]): string {
  if (!right) return "wrong";
  return want == null && got == null ? "-" : "ok";
}

function perRequest(scores: CaseScore[]) {
  const n = (items: LineScore[], right: (l: LineScore) => boolean) => String(items.filter(right).length);
  table([
    ["Request", "Kind", "Lines", "Found", "False", "Item", "Listed", "Qty", "Price", ...HEADER_FIELDS.map((f) => FIELD_LABEL[f]), "ms"],
    ...scores.map((s) => {
      const priced = s.lines.filter((l) => l.expected.requestedPrice != null || l.price === false);
      return [
        s.id,
        s.kind,
        String(s.lines.length),
        n(s.lines, (l) => l.got != null),
        s.extra.length ? String(s.extra.length) : "-",
        n(s.lines, (l) => l.item === "first"),
        n(s.lines, (l) => l.item === "first" || l.item === "listed"),
        n(s.lines, (l) => l.qty === true),
        priced.length ? `${n(priced, (l) => l.price === true)}/${priced.length}` : "-",
        ...HEADER_FIELDS.map((f) => headerCell(s.header[f])),
        s.ms.toFixed(1),
      ];
    }),
  ]);
}

/** checked: --ci holds this set to the targets. Naming them beside another set would read as a failure. */
function totals(summary: Summary, scores: CaseScore[], checked: boolean) {
  const row = (label: string, ratio: Ratio, note = "") => [label, note, of(ratio), pct(ratio)];
  const verdict = (label: string) => {
    if (!checked) return "";
    const target = TARGETS.find((t) => t.label === label)!;
    const limit = { "at-least": `at least ${target.limit * 100}%`, under: `under ${target.limit * 100}%`, none: "none" }[target.rule];
    return `${meets(target, summary) ? "met" : "MISSED"}, target ${limit}`;
  };
  const header = (field: HeaderField) => {
    const { stated, invented } = summary.header[field];
    return row(FIELD_LABEL[field], stated, invented ? `${invented} invented` : "");
  };
  table([
    row("Lines found", summary.found, verdict("Lines found")),
    row("False lines", summary.falseLines, verdict("False lines")),
    row("Wrong with nothing on screen to say so", summary.silent, verdict("Wrong with nothing on screen to say so")),
    row("Right item first", summary.item, verdict("Right item first")),
    row("Right item first or listed", summary.listed),
    row("Right quantity", summary.qty, verdict("Right quantity")),
    row("Requested price", summary.price, summary.inventedPrices ? `${summary.inventedPrices} invented` : ""),
    ...HEADER_FIELDS.map(header),
  ]);

  say();
  say("How often each confidence band is right");
  table([
    row("  90 and up", summary.bands.high, verdict("Right when confidence is 90 or more")),
    row("  70 to 89", summary.bands.check),
    row("  under 70", summary.bands.low, "stops for a person"),
    row("  no match", summary.bands.none, "right when we do not carry it"),
  ]);

  const { stopped, glance, waved } = summary.ambiguous;
  if (stopped + glance + waved > 0) {
    say(
      `Lines only the contractor can settle: ${stopped} stopped for a person, ${glance} marked for a check, ${waved} waved through.`,
    );
  }
  if (summary.untested > 0) {
    say(`${plural(summary.untested, "line")} left out: the right item is not in the catalog yet.`);
  }

  const ms = scores.map((s) => s.ms);
  const slowest = scores.reduce((a, b) => (b.ms > a.ms ? b : a));
  say(
    `Time per request: median ${median(ms).toFixed(1)} ms, slowest ${slowest.ms.toFixed(1)} ms (${slowest.id}, ${plural(slowest.lines.length, "line")}).`,
  );
}

const quote = (text: string) => `"${text.replace(/\s+/g, " ").trim()}"`;

function itemName(id: string | null | undefined): string {
  if (!id) return "not in our catalog";
  const sku = DEMO_BOOK.sku(id);
  return sku ? `${sku.mpn} (${sku.description})` : `${id} (not in the catalog yet)`;
}

const offered = (c: Candidate | null) =>
  c ? `${itemName(c.skuId)} at ${Math.round(c.confidence)}, ${c.method}: ${c.evidence.join("; ")}` : "no match";

function describe(line: LineScore, id: string) {
  const { expected, got } = line;
  say(`  ${id}  ${quote(expected.text)}`);
  say(`    right:  ${expected.qty} x ${itemName(expected.skuId)}${expected.requestedPrice != null ? ` at ${expected.requestedPrice}` : ""}`);
  if (!got) return say("    engine: line not found");
  const price = got.requestedPrice != null ? ` at ${got.requestedPrice}` : "";
  say(`    engine: ${got.qty} x ${offered(got.match)}${price}`);
  if (line.item !== "first") {
    for (const other of got.alternatives) say(`            or ${offered(other)}`);
  }
}

const lineName = (line: OrderLine) => `${quote(line.source.text)} read as ${line.qty} x ${offered(line.match)}`;

function failures(scores: CaseScore[]) {
  const missed = (l: LineScore) =>
    l.item !== "untested" && (!l.got || l.item !== "first" || l.qty === false || l.price === false);
  say("Misses");
  let clean = true;
  for (const s of scores) {
    for (const line of s.lines.filter(missed)) {
      describe(line, s.id);
      clean = false;
    }
    for (const line of s.extra) {
      say(`  ${s.id}  not a line: ${lineName(line)}`);
      clean = false;
    }
    for (const field of HEADER_FIELDS) {
      const { want, got, right } = s.header[field];
      if (right) continue;
      say(`  ${s.id}  ${FIELD_LABEL[field].toLowerCase()}: right is ${want ?? "nothing"}, engine says ${got ?? "nothing"}`);
      clean = false;
    }
  }
  if (clean) say("  none");
}

function silent(scores: CaseScore[]) {
  const mistakes = scores.map((s) => ({ id: s.id, ...silentMistakes(s) }));
  const count = mistakes.reduce((sum, { misread, invented }) => sum + misread.length + invented.length, 0);
  say(`Wrong with nothing on screen to say so: ${count || "none"}`);
  for (const { id, misread, invented } of mistakes) {
    for (const line of misread) describe(line, id);
    for (const line of invented) say(`  ${id}  not a line: ${lineName(line)}`);
  }
}

function report(title: string, scores: CaseScore[], detail: boolean, checked: boolean): Summary {
  const summary = summarise(scores);
  say(`${title}: ${plural(scores.length, "request")}, ${plural(summary.found.of, "line")}`);
  if (scores.length === 0) return summary;
  say();
  if (detail) {
    perRequest(scores);
    say();
  }
  totals(summary, scores, checked);
  say();

  const sure = scores.flatMap((s) => s.lines.filter(confidentlyWrong).map((line) => ({ line, id: s.id })));
  if (detail) {
    say(`Confident and wrong: ${sure.length || "none"}`);
    for (const { line, id } of sure) describe(line, id);
    silent(scores);
    const typos = scores.flatMap((s) => s.notInText.map((text) => `  ${s.id}  ${quote(text)}`));
    if (typos.length > 0) say(`Mistakes in the answer key, these words are not in the text:\n${typos.join("\n")}`);
    if (flags.has("failures")) {
      say();
      failures(scores);
    }
  } else {
    say(`Confident and wrong: ${sure.length || "none"}`);
  }
  say();
  return summary;
}

/* ------------------------------------------------------------------ */

const chosen = (cases: Case[]) => (only ? cases.filter((c) => only.includes(c.id)) : cases);

async function main() {
  const blind = await blindSet();
  const sets = {
    seeded: { title: "Seeded requests", scores: score(chosen(seeded)), show: true },
    heldOut: { title: "Practice requests", scores: score(chosen(heldOut)), show: flags.has("show-held-out") },
    ...(blind.length > 0 && { blind: { title: "Blind requests", scores: score(chosen(blind)), show: flags.has("show-blind") } }),
  };
  const [, junkMs] = timed(() => runEngine({ text: junk(), receivedAt: NOW.toISOString() }, DEMO_BOOK));

  if (flags.has("json")) {
    const results = Object.entries(sets).map(([name, { scores, show }]) => [name, { summary: summarise(scores), ...(show ? { requests: scores } : {}) }]);
    console.log(JSON.stringify({ now: NOW.toISOString(), items: DEMO_BOOK.skus.length, indexMs, junkMs, ...Object.fromEntries(results) }, null, 2));
  } else {
    say(`Catalog of ${plural(DEMO_BOOK.skus.length, "item")}. Dates are read as if today were ${weekdayDate(NOW)}.`);
    say(`Index built in ${indexMs.toFixed(0)} ms. 60,000 characters of junk read in ${junkMs.toFixed(0)} ms.`);
    say();
    for (const [name, { title, scores, show }] of Object.entries(sets)) if (scores.length > 0) report(title, scores, show, name === "seeded");
    if (heldOut.length === 0) say("Practice requests: not written yet.");
    console.log(out.join("\n"));
  }

  if (flags.has("ci")) check(sets.seeded.scores);
}

/** Fails the build when the seeded requests miss a target. */
function check(scores: CaseScore[]) {
  const summary = summarise(scores);
  const missed = TARGETS.filter((target) => !meets(target, summary));
  const badKey = scores.some((s) => s.notInText.length > 0);
  if (badKey) console.error("Some expected words are not in the text of their request.");
  for (const target of missed) console.error(`Missed: ${target.label}, ${target.rule === "none" ? of(target.ratio(summary)) : pct(target.ratio(summary))}`);
  if (missed.length > 0 || badKey) process.exitCode = 1;
}

void main();
