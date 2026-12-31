import { Link, Text, View } from "@react-pdf/renderer";
import {
  DataTable,
  FIGURES,
  Heading,
  KeyFigures,
  Letterhead,
  paper,
  PAPER_WIDTH,
  PaperDocument,
  Paragraph,
} from "@/lib/export/pdf-parts";
import { PDF } from "@/lib/export/pdf-theme";
import { printable } from "@/lib/export/text-fit";
import type { BusinessCase, SwingRow } from "@/lib/roi-case";

/** The business case on paper: the answer and its working, then every assumption. */

type Assumption = BusinessCase["assumptions"][number];

const RULE = { borderBottomWidth: 0.75, borderBottomColor: PDF.line } as const;

/** Whose document it is. Not the distributor's own letterhead, which belongs on their quotes. */
const FROM = {
  name: "OrderDesk Pro",
  tagline: "The quote desk for parts distributors",
  address: [],
  phone: "",
  email: "",
  accent: PDF.carbon,
  logo: null,
};

function Statement({ parts, foot }: Pick<BusinessCase, "parts" | "foot">) {
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: PDF.ink }}>
      {parts.map(({ title, claim, value, steps }) => (
        <View key={title} style={[RULE, { paddingTop: 5, paddingBottom: 4 }]} wrap={false}>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={[paper.strong, { fontSize: 10, lineHeight: "14pt" }]}>{title}</Text>
            <Text style={[paper.strong, FIGURES, { fontSize: 10, lineHeight: "14pt" }]}>{value}</Text>
          </View>
          <Text style={[paper.quiet, { marginBottom: 2 }]}>{printable(claim)}</Text>
          {steps.map(({ of, gives }) => (
            <View key={of} style={{ flexDirection: "row", justifyContent: "space-between", paddingLeft: 12 }}>
              <Text style={paper.quiet}>{printable(of)}</Text>
              <Text style={FIGURES}>{printable(gives)}</Text>
            </View>
          ))}
        </View>
      ))}
      {foot.map(({ label, value }, i) => {
        const last = i === foot.length - 1;
        return (
          <View
            key={label}
            style={[
              { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 },
              last ? { borderTopWidth: 1, borderTopColor: PDF.ink } : {},
            ]}
            wrap={false}
          >
            <Text style={[{ fontSize: 10, lineHeight: "14pt" }, last ? paper.strong : {}]}>{printable(label)}</Text>
            <Text style={[FIGURES, { fontSize: last ? 12 : 10, lineHeight: "14pt" }, last ? paper.strong : {}]}>
              {printable(value)}
            </Text>
          </View>
        );
      })}
      {/* Two rules under a total, as a bookkeeper draws them. */}
      <View style={{ height: 2.5, borderTopWidth: 0.75, borderBottomWidth: 0.75, borderColor: PDF.ink }} />
    </View>
  );
}

const TRACK = 186;
/** The longest label and its range on one line. */
const NAMES = 222;

/** How far the total moves with each number, around where it stands now. */
function Swings({ swings, total }: { swings: SwingRow[]; total: number }) {
  const low = Math.min(total, ...swings.map((s) => Math.min(s.lower, s.higher)));
  const high = Math.max(total, ...swings.map((s) => Math.max(s.lower, s.higher)));
  const at = (value: number) => (high === low ? TRACK / 2 : ((value - low) / (high - low)) * TRACK);
  const bar = (value: number, color: string) => (
    <View
      style={{
        position: "absolute",
        top: 6,
        height: 7,
        left: Math.min(at(value), at(total)),
        width: Math.max(0.5, Math.abs(at(value) - at(total))),
        backgroundColor: color,
      }}
    />
  );
  return (
    <View style={{ marginBottom: 6 }}>
      {swings.map(({ id, label, moved, lower, higher, range }) => (
        <View key={id} style={[RULE, { flexDirection: "row", alignItems: "center", height: 19 }]} wrap={false}>
          <Text style={{ width: NAMES }}>
            {printable(label)}
            <Text style={paper.label}>{`  ${printable(moved)}`}</Text>
          </Text>
          <View style={{ width: TRACK, height: 19, position: "relative" }}>
            {bar(lower, "#94a3b8")}
            {bar(higher, PDF.carbon)}
            <View style={{ position: "absolute", left: at(total) - 0.5, top: 2, width: 1, height: 15, backgroundColor: PDF.ink }} />
          </View>
          <Text style={[FIGURES, { width: PAPER_WIDTH - NAMES - TRACK, textAlign: "right" }]}>{range}</Text>
        </View>
      ))}
    </View>
  );
}

function LeftOut({ title, items, width }: { title: string; items: string[]; width: number }) {
  return (
    <View style={{ width, marginRight: 18 }}>
      <Text style={paper.label}>{title}</Text>
      {items.map((item) => (
        <Text key={item} style={[paper.quiet, { marginTop: 2 }]}>
          {printable(item)}
        </Text>
      ))}
    </View>
  );
}

function Assumptions({ of }: { of: BusinessCase }) {
  const priced = of.assumptions.some(({ breaks }) => breaks);
  return (
    <>
      <Heading
        note={
          priced
            ? "Breaks even at: how bad that number alone could be before the year stops paying."
            : "Change any of these in the calculator and the rest follows."
        }
      >
        What it assumes
      </Heading>
      <DataTable
        columns={[
          { header: "Number", value: (row) => row.label, flex: 3 },
          { header: "Used", value: (row) => row.value, flex: 0.9, align: "right", strong: true },
          ...(priced
            ? [{ header: "Breaks even at", value: (row: Assumption) => row.breaks ?? "", flex: 1.3, align: "right" as const }]
            : []),
          { header: "Where it comes from", value: (row) => `${row.from}. ${row.note}`, flex: priced ? 5.3 : 6.6 },
        ]}
        rows={of.assumptions}
      />
      {of.sample ? <Text style={paper.quiet}>{printable(of.sample)}</Text> : null}
      {of.sources.map(({ label, url }) => (
        <Text key={url} style={paper.quiet}>
          {"Source: "}
          <Link src={url} style={{ color: PDF.carbon, textDecoration: "none" }}>
            {printable(label)}
          </Link>
        </Text>
      ))}
    </>
  );
}

export function BusinessCasePdf({ of }: { of: BusinessCase }) {
  return (
    <PaperDocument title={of.title} brand={FROM} footer={of.company ? `Prepared for ${of.company}` : undefined}>
      <Letterhead
        brand={FROM}
        title={of.title}
        lines={[of.date, ...(of.company ? [`Prepared for ${of.company}`] : [])]}
      />
      <Paragraph>{of.opening}</Paragraph>
      <KeyFigures items={of.figures} />
      {of.stillSample ? <Text style={paper.quiet}>{of.stillSample}</Text> : null}
      <Heading>How it is worked out</Heading>
      <Statement parts={of.parts} foot={of.foot} />
      <Text style={[paper.quiet, { marginTop: 6, maxWidth: 440 }]}>{printable(of.priceWords)}</Text>
      <Text style={[paper.quiet, { marginTop: 4, maxWidth: 440 }]}>{printable(of.check)}</Text>

      {of.link ? (
        <Link src={of.link} style={{ color: PDF.carbon, marginTop: 4, textDecoration: "none" }}>
          Open the calculator with these numbers
        </Link>
      ) : null}

      {/* The answer and its working on one page, what they rest on overleaf, where a heading needs no room above it. */}
      <View break style={{ marginBottom: -14 }} />
      <Assumptions of={of} />
      <Heading note="Each number a quarter lower, in grey, and a quarter higher, in blue. The line is the total now.">
        Which number matters most
      </Heading>
      <Swings swings={of.swings} total={of.total} />

      <View wrap={false}>
        <Heading>What was not counted</Heading>
        <View style={{ flexDirection: "row" }}>
          <LeftOut title="Would make it smaller" items={of.notCounted.smaller} width={300} />
          <LeftOut title="Would make it bigger" items={of.notCounted.bigger} width={PAPER_WIDTH - 300 - 18} />
        </View>
      </View>
    </PaperDocument>
  );
}
