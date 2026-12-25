import { Link, Text, View } from "@react-pdf/renderer";
import {
  DataTable,
  FIGURES,
  Heading,
  KeyFigures,
  Letterhead,
  Notes,
  paper,
  PAPER_WIDTH,
  PaperDocument,
  Paragraph,
} from "@/lib/export/pdf-parts";
import { PDF } from "@/lib/export/pdf-theme";
import { printable } from "@/lib/export/text-fit";
import type { BusinessCase, SwingRow } from "@/lib/roi-case";

/** The business case on paper: the answer and its working, then every assumption. */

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
        <View key={title} style={[RULE, { paddingTop: 6, paddingBottom: 5 }]} wrap={false}>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={[paper.strong, { fontSize: 10, lineHeight: "14pt" }]}>{title}</Text>
            <Text style={[paper.strong, FIGURES, { fontSize: 10, lineHeight: "14pt" }]}>{value}</Text>
          </View>
          <Text style={[paper.quiet, { marginBottom: 3 }]}>{printable(claim)}</Text>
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
              { flexDirection: "row", justifyContent: "space-between", paddingVertical: 5 },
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

const TRACK = 230;

/** How far the total moves with each number, around where it stands now. */
function Swings({ swings, total }: { swings: SwingRow[]; total: number }) {
  const low = Math.min(total, ...swings.map((s) => Math.min(s.lower, s.higher)));
  const high = Math.max(total, ...swings.map((s) => Math.max(s.lower, s.higher)));
  const at = (value: number) => (high === low ? TRACK / 2 : ((value - low) / (high - low)) * TRACK);
  const bar = (value: number, color: string) => (
    <View
      style={{
        position: "absolute",
        top: 7,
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
        <View key={id} style={[RULE, { flexDirection: "row", alignItems: "center", height: 21 }]} wrap={false}>
          <Text style={{ width: 178 }}>
            {printable(label)}
            <Text style={paper.label}>{`  ${printable(moved)}`}</Text>
          </Text>
          <View style={{ width: TRACK, height: 21, position: "relative" }}>
            {bar(lower, "#94a3b8")}
            {bar(higher, PDF.carbon)}
            <View style={{ position: "absolute", left: at(total) - 0.5, top: 3, width: 1, height: 15, backgroundColor: PDF.ink }} />
          </View>
          <Text style={[FIGURES, { width: PAPER_WIDTH - 178 - TRACK, textAlign: "right" }]}>{range}</Text>
        </View>
      ))}
    </View>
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
      <Heading>How it is worked out</Heading>
      <Statement parts={of.parts} foot={of.foot} />
      <Text style={[paper.quiet, { marginTop: 6, maxWidth: 440 }]}>{printable(of.priceWords)}</Text>
      <Text style={[paper.quiet, { marginTop: 4, maxWidth: 440 }]}>{printable(of.check)}</Text>

      <Heading note="Change any of these in the calculator and the rest follows.">What it assumes</Heading>
      <DataTable
        columns={[
          { header: "Number", value: (row) => row.label, flex: 2.1 },
          { header: "Used", value: (row) => row.value, flex: 0.8, align: "right", strong: true },
          { header: "From", value: (row) => row.from, flex: 1.4 },
          { header: "Why", value: (row) => row.note, flex: 4.2 },
        ]}
        rows={of.assumptions}
      />

      <Heading note="Each number a quarter lower, in grey, and a quarter higher, in blue. The upright line is the total above.">
        Which number matters most
      </Heading>
      <Swings swings={of.swings} total={of.total} />
      {of.breakEvens ? (
        <>
          <Heading note="Any one of these alone, with the rest as entered.">How wrong it can be and still pay</Heading>
          <DataTable
            columns={[
              { header: "Number", value: (row) => row.label, flex: 2 },
              { header: "As entered", value: (row) => row.entered, align: "right" },
              { header: "Breaks even at", value: (row) => row.at, align: "right", strong: true },
            ]}
            rows={of.breakEvens.rows}
            empty="Any one of them could come to nothing."
          />
        </>
      ) : null}

      <Heading>What was not counted</Heading>
      <Paragraph quiet>{`Would make it smaller. ${of.notCounted.smaller.join(" ")}`}</Paragraph>
      <Paragraph quiet>{`Would make it bigger. ${of.notCounted.bigger.join(" ")}`}</Paragraph>
      {of.sources.length > 0 ? (
        <Notes items={of.sources.map(({ label, url }) => `Source: ${label}. ${url}`)} />
      ) : null}
      <Link src={of.link} style={{ color: PDF.carbon, marginTop: 6, textDecoration: "none" }}>
        Open the calculator with these numbers
      </Link>
    </PaperDocument>
  );
}
