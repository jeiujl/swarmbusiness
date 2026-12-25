import { Text, View } from "@react-pdf/renderer";
import { formInks } from "@/lib/export/color";
import {
  Bullets,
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
  type PdfColumn,
} from "@/lib/export/pdf-parts";
import { PDF } from "@/lib/export/pdf-theme";
import { drawChart } from "@/lib/export/report-chart";
import { columnWidths } from "@/lib/export/report-columns";
import type { Cell, Chart, Figure, Report, Section, Table } from "@/lib/export/report-model";
import { printable, textWidth } from "@/lib/export/text-fit";
import type { Brand } from "@/lib/types";

/** A report as Letter pages. The same report as report-html.ts, with nothing to click. */

const said = (text: string | null | false | undefined): text is string => Boolean(text);

/** For the desk's own reading: what it is on the left, whose it is on the right. */
function DeskHead({ report, brand }: { report: Report; brand: Brand }) {
  const { title, subject, period, scope, made } = report;
  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "space-between",
        paddingBottom: 10,
        borderBottomWidth: 1.5,
        borderBottomColor: formInks(brand.accent).accent,
      }}
    >
      <View style={{ width: 300 }}>
        <Text style={paper.title}>{printable(subject ?? title)}</Text>
        {[subject && title, period, scope].filter(said).map((line) => (
          <Text key={line} style={paper.quiet}>
            {printable(line)}
          </Text>
        ))}
      </View>
      <View style={{ width: 210 }}>
        <Text style={[paper.strong, { textAlign: "right" }]}>{printable(brand.name)}</Text>
        {[made, "Internal, not for customers"].map((line) => (
          <Text key={line} style={[paper.quiet, { textAlign: "right" }]}>
            {printable(line)}
          </Text>
        ))}
      </View>
    </View>
  );
}

const Facts = ({ items }: { items: Figure[] }) => (
  <View style={{ flexDirection: "row", flexWrap: "wrap", marginBottom: 4 }}>
    {items.map(({ label, value }) => (
      <Text key={label + value} style={{ marginRight: 16 }}>
        <Text style={paper.label}>{`${printable(label)}  `}</Text>
        {printable(value)}
      </Text>
    ))}
  </View>
);

const CHART = { height: 104, above: 16, below: 16, thickest: 18 } as const;

function Columns({ chart, color }: { chart: Chart; color: string }) {
  const { ticks, columns } = drawChart(chart);
  const left = Math.max(...ticks.map(({ label }) => (label ? textWidth(label, 9, 400) + 6 : 0)));
  const slot = (PAPER_WIDTH - left) / columns.length;
  const thick = Math.max(1.5, Math.min(CHART.thickest, slot * 0.62));
  /** A name or a value may be wider than its column. It stands centred on it all the same. */
  const centred = { position: "absolute", left: -30, right: -30, textAlign: "center" } as const;
  return (
    <View style={{ height: CHART.above + CHART.height + CHART.below, marginBottom: 6, position: "relative" }} wrap={false}>
      {ticks.map(({ at, label }) => (
        <View key={label} style={{ position: "absolute", left: 0, right: 0, top: CHART.above + CHART.height * (1 - at) }}>
          {label ? (
            <Text style={[paper.label, FIGURES, { position: "absolute", top: -6, width: left - 6, textAlign: "right" }]}>
              {printable(label)}
            </Text>
          ) : null}
          <View style={{ marginLeft: left, borderTopWidth: 0.75, borderTopColor: at === 0 ? PDF.ink3 : PDF.line }} />
        </View>
      ))}
      {columns.map(({ height, text, short, long, labelled }, i) => (
        <View
          key={long}
          style={{ position: "absolute", left: left + slot * i, width: slot, top: CHART.above, height: CHART.height }}
        >
          {height > 0 ? (
            <View
              style={{
                position: "absolute",
                bottom: 0,
                left: (slot - thick) / 2,
                width: thick,
                height: CHART.height * height,
                backgroundColor: color,
                borderTopLeftRadius: Math.min(3, thick / 2),
                borderTopRightRadius: Math.min(3, thick / 2),
              }}
            />
          ) : null}
          {labelled ? (
            <Text style={[centred, paper.strong, FIGURES, { bottom: CHART.height * height + 2 }]}>{printable(text)}</Text>
          ) : null}
          {short ? <Text style={[centred, paper.label, { top: CHART.height + 4 }]}>{printable(short)}</Text> : null}
        </View>
      ))}
    </View>
  );
}

function Rows({ table, half }: { table: Table; half?: boolean }) {
  if (table.rows.length === 0) return <Text style={paper.quiet}>{printable(table.empty)}</Text>;
  const widths = columnWidths(table, half);
  const columns = table.head.map(
    ({ header, right }, at): PdfColumn<Cell[]> => ({
      header,
      flex: widths[at],
      align: right ? "right" : "left",
      value: (cells) => cells[at].text,
      under: (cells) => cells[at].under,
      said: (cells) => cells[at].said,
    }),
  );
  return (
    <>
      <DataTable columns={columns} rows={table.rows} total={table.total?.map(({ text }) => text)} />
      {table.more > 0 ? <Text style={paper.quiet}>{`And ${table.more} more.`}</Text> : null}
    </>
  );
}

const Part = ({ section: { title, note, chart, table, half }, color }: { section: Section; color: string }) => (
  <>
    <Heading note={note}>{title}</Heading>
    {chart ? <Columns chart={chart} color={color} /> : null}
    {chart?.labelled ? null : <Rows table={table} half={half} />}
  </>
);

/** Sections that take half the width stand side by side. */
const inRows = (sections: Section[]): Section[][] =>
  sections.reduce<Section[][]>((rows, section) => {
    const last = rows.at(-1);
    if (section.half && last?.length === 1 && last[0].half) last.push(section);
    else rows.push([section]);
    return rows;
  }, []);

const GUTTER = 24;

export function ReportPdf({ report, brand }: { report: Report; brand: Brand }) {
  const { title, subject, period, empty, forCustomer, lead, facts = [], figures, points, sections, notes } = report;
  const color = formInks(brand.accent).strong;
  const name = [subject, title].filter(said).join(", ");
  return (
    <PaperDocument title={name} brand={brand} footer={forCustomer ? brand.name : `${brand.name}, internal`}>
      {forCustomer ? (
        <Letterhead brand={brand} title={title} lines={[subject, period].filter(said)} />
      ) : (
        <DeskHead report={report} brand={brand} />
      )}
      {empty ? (
        <View style={{ marginTop: 28 }}>
          <Text style={paper.heading}>{printable(empty.title)}</Text>
          <Paragraph quiet>{empty.body}</Paragraph>
        </View>
      ) : (
        <>
          <View style={{ marginTop: forCustomer ? 2 : 12 }}>
            <Paragraph>{lead}</Paragraph>
          </View>
          {facts.length > 0 ? <Facts items={facts} /> : null}
          {figures.length > 0 ? <KeyFigures items={figures} /> : null}
          {points ? (
            <>
              <Heading>{points.title}</Heading>
              <Bullets items={points.items} />
            </>
          ) : null}
          {inRows(sections).map(([left, right]) =>
            right ? (
              <View key={left.title} style={{ flexDirection: "row" }} wrap={false}>
                {[left, right].map((section, i) => (
                  <View key={section.title} style={{ width: (PAPER_WIDTH - GUTTER) / 2, marginLeft: i * GUTTER }}>
                    <Part section={section} color={color} />
                  </View>
                ))}
              </View>
            ) : (
              <Part key={left.title} section={left} color={color} />
            ),
          )}
          <Notes items={notes} />
        </>
      )}
    </PaperDocument>
  );
}
