import { Fragment } from "react";
import { Document, Page, Text, View } from "@react-pdf/renderer";
import { FIGURES, Logo, paper, type PdfStyle } from "@/lib/export/pdf-parts";
import { PDF } from "@/lib/export/pdf-theme";
import {
  layoutQuote,
  type Box,
  type LaidQuote,
  type LineRow,
  type QuotePage,
  type SkippedRow,
} from "@/lib/export/quote-layout";
import {
  CLOSING,
  FOOTER,
  GUTTER,
  LETTERHEAD,
  PAGE,
  PARTY,
  ROW,
  ROW_HEADING,
  RUNNING_HEAD,
  SIGN,
  STRIP,
  TABLE_HEAD,
  TEXT,
  UOM_GAP,
} from "@/lib/export/quote-measures";
import { quoteSheet, type QuoteSheet } from "@/lib/export/quote-sheet";
import { figuresWidth } from "@/lib/export/text-fit";
import type { Brand, Quote } from "@/lib/types";

/** The quote on US Letter. Pages come ready cut from quote-layout.ts. */

const strong: PdfStyle = { fontSize: TEXT.strong, fontWeight: 600 };
const figure: PdfStyle = { ...FIGURES, textAlign: "right" };
/** What one digit of a price takes, drawn a little closer than it is wide. */
const PRICE_DIGIT = figuresWidth("0", TEXT.size) - 0.25;
/** Brings the smaller columns down to the baseline of the part number. */
const beside: PdfStyle = { paddingTop: 0.9 };

interface Drawn {
  sheet: QuoteSheet;
  laid: LaidQuote;
}

const inksOf = (sheet: QuoteSheet) => {
  const { inks } = sheet.seller;
  return {
    label: { color: inks.label } as PdfStyle,
    hairline: { borderColor: inks.hairline, borderStyle: "solid" } as PdfStyle,
    rule: { borderColor: inks.accent, borderStyle: "solid" } as PdfStyle,
  };
};

/** Text that was already broken into lines. */
const Lines = ({ lines, style = {} }: { lines: string[]; style?: PdfStyle }) => (
  <Text style={style}>{lines.join("\n")}</Text>
);

function Seller({ sheet, laid }: Drawn) {
  const { logo } = sheet.seller;
  return (
    <View style={{ width: LETTERHEAD.seller }}>
      {logo ? <Logo src={logo} /> : <Lines lines={laid.seller.name} style={paper.title} />}
      <Lines lines={[...laid.seller.under.flat(), ...laid.seller.reach]} style={paper.quiet} />
    </View>
  );
}

function Opening({ sheet, laid }: Drawn) {
  const { label, rule } = inksOf(sheet);
  const right: PdfStyle = { textAlign: "right" };
  return (
    <>
      <View
        style={[
          rule,
          {
            flexDirection: "row",
            justifyContent: "space-between",
            paddingBottom: LETTERHEAD.gap - LETTERHEAD.rule,
            marginBottom: LETTERHEAD.gap,
            borderBottomWidth: LETTERHEAD.rule,
          },
        ]}
      >
        <Seller sheet={sheet} laid={laid} />
        <View style={{ width: LETTERHEAD.about }}>
          <Text style={[paper.title, right]}>{sheet.title}</Text>
          {sheet.revision ? <Text style={[paper.strong, right]}>{sheet.revision}</Text> : null}
          <Text style={[paper.quiet, right]}>{sheet.issued}</Text>
          <Text style={[paper.quiet, right]}>{`Good through ${sheet.validUntil}`}</Text>
        </View>
      </View>
      <View style={{ flexDirection: "row", marginBottom: PARTY.gap }}>
        {laid.parties.map(([first, ...rest], i) => (
          <View key={i} style={{ width: PARTY.width }}>
            <Text style={[label, { height: PARTY.label }]}>{sheet.parties[i].label}</Text>
            <Lines lines={first} style={paper.strong} />
            {rest.length > 0 ? <Lines lines={rest.flat()} /> : null}
          </View>
        ))}
      </View>
      <Strip sheet={sheet} boxes={laid.facts} />
    </>
  );
}

/** Boxes with their label in the corner, the way order forms have always had them. */
function Strip({ sheet, boxes, height }: { sheet: QuoteSheet; boxes: Box[]; height?: number }) {
  const { label, hairline } = inksOf(sheet);
  return (
    <View style={[hairline, { flexDirection: "row", borderWidth: ROW.rule, height }]}>
      {boxes.map(({ label: name, width, value }, i) => (
        <View
          key={name}
          style={[
            hairline,
            {
              width,
              paddingHorizontal: STRIP.padX,
              paddingVertical: STRIP.padY,
              borderLeftWidth: i === 0 ? 0 : ROW.rule,
            },
          ]}
        >
          <Text style={label}>{name}</Text>
          {value.length > 0 ? <Lines lines={value} style={strong} /> : null}
        </View>
      ))}
    </View>
  );
}

function RunningHead({ laid }: { laid: LaidQuote }) {
  return (
    <View
      style={{
        height: RUNNING_HEAD,
        flexDirection: "row",
        justifyContent: "space-between",
        color: PDF.ink2,
      }}
    >
      <Text>{laid.running.left}</Text>
      <Text>{laid.running.right}</Text>
    </View>
  );
}

function TableHead({ sheet, laid: { columns } }: Drawn) {
  const { label, rule } = inksOf(sheet);
  const cell = (width: number, more: PdfStyle = {}): PdfStyle => ({ ...label, width, ...more });
  const right: PdfStyle = { textAlign: "right" };
  return (
    <View
      style={[rule, { height: TABLE_HEAD, paddingTop: 4, flexDirection: "row", borderBottomWidth: ROW.rule }]}
    >
      <Text style={cell(columns.position)}> </Text>
      <Text style={cell(columns.item)}>Item</Text>
      <Text style={cell(columns.availability)}>Availability</Text>
      <Text style={cell(columns.qty, right)}>Qty</Text>
      <Text style={cell(columns.uom, { paddingLeft: UOM_GAP })}>Unit</Text>
      <Text style={cell(columns.price, right)}>Price</Text>
      <Text style={cell(columns.extended, right)}>Extended</Text>
    </View>
  );
}

const Heading = ({ words }: { words: string | null }) =>
  words ? <Text style={[paper.strong, { height: ROW_HEADING, paddingTop: 8 }]}>{words}</Text> : null;

function Line({ row, sheet, laid: { columns } }: Drawn & { row: LineRow }) {
  const { label, hairline } = inksOf(sheet);
  const { line } = row;
  return (
    <View style={[hairline, { height: row.height, paddingTop: ROW.pad, borderBottomWidth: ROW.rule }]}>
      <View style={{ flexDirection: "row" }}>
        <Text style={[FIGURES, label, beside, { width: columns.position }]}>{line.position}</Text>
        <View style={{ width: columns.item, paddingRight: GUTTER }}>
          <Text>
            <Text style={strong}>{row.mpn.join("\n")}</Text>
            <Text style={paper.quiet}>{`${row.brandBeside ? "   " : "\n"}${row.brand.join("\n")}`}</Text>
          </Text>
          <Lines lines={row.description} />
        </View>
        <Lines
          lines={row.availability}
          style={{ ...beside, width: columns.availability, paddingRight: GUTTER }}
        />
        <Text style={[figure, beside, { width: columns.qty }]}>{line.qty}</Text>
        <Text style={[beside, { width: columns.uom, paddingLeft: UOM_GAP }]}>{line.uom}</Text>
        <Text style={[figure, beside, { width: columns.price, paddingRight: line.priceTail * PRICE_DIGIT }]}>{line.price}</Text>
        <Text style={[figure, beside, { width: columns.extended }]}>{line.extended}</Text>
      </View>
      {row.note.length > 0 ? (
        <Lines lines={row.note} style={{ marginLeft: columns.position, color: PDF.ink2 }} />
      ) : null}
    </View>
  );
}

function Skipped({ row, sheet, laid: { columns } }: Drawn & { row: SkippedRow }) {
  return (
    <>
      <Heading words={row.heading} />
      <View
        style={[
          inksOf(sheet).hairline,
          { height: row.height, paddingTop: ROW.pad, borderBottomWidth: ROW.rule, flexDirection: "row" },
        ]}
      >
        <Lines
          lines={row.text}
          style={{
            width: columns.item,
            marginLeft: columns.position,
            paddingRight: GUTTER,
            fontStyle: "italic",
          }}
        />
        <Lines lines={row.reason} style={{ color: PDF.ink2 }} />
      </View>
    </>
  );
}

function Closing({ sheet, laid }: Drawn) {
  const { rule } = inksOf(sheet);
  const row: PdfStyle = { flexDirection: "row", justifyContent: "space-between" };
  return (
    <>
      <View style={[row, { paddingTop: CLOSING.gap }]}>
        <View style={{ width: CLOSING.notes }}>
          <Lines lines={laid.toOrder} style={paper.strong} />
          {laid.notes.map((note) => (
            <Lines key={note[0]} lines={note} style={{ marginTop: CLOSING.noteGap, color: PDF.ink2 }} />
          ))}
        </View>
        <View style={{ width: CLOSING.totals }}>
          {sheet.totals.map(({ label, value }) => (
            <View key={label} style={[row, { height: CLOSING.totalsLine }]}>
              <Text style={paper.quiet}>{label}</Text>
              <Text style={value.startsWith("$") ? figure : {}}>{value}</Text>
            </View>
          ))}
          <View
            style={[
              rule,
              row,
              {
                height: CLOSING.totalLine,
                marginTop: CLOSING.totalGap,
                paddingTop: 5,
                borderTopWidth: LETTERHEAD.rule,
                color: sheet.seller.inks.strong,
                fontSize: 12,
                lineHeight: "15pt",
                fontWeight: 600,
              },
            ]}
          >
            <Text>Total</Text>
            <Text style={figure}>{sheet.total}</Text>
          </View>
        </View>
      </View>
      {/* Pushes the signature strip to the foot, so a one-line quote is still a whole form. */}
      <View style={{ flexGrow: 1, minHeight: SIGN.gap }} />
      <Strip sheet={sheet} boxes={laid.sign} height={SIGN.height} />
    </>
  );
}

function Sheet({ page, sheet, laid }: Drawn & { page: QuotePage }) {
  return (
    <Page
      size="LETTER"
      wrap={false}
      style={[
        paper.page,
        { paddingTop: PAGE.top, paddingBottom: PAGE.bottom, paddingHorizontal: PAGE.side },
      ]}
    >
      {/* The renderer cuts an unwrapped page to its content, so the content is made page high. */}
      <View style={{ height: PAGE.height - PAGE.top - PAGE.bottom }}>
        {page.number === 1 ? <Opening sheet={sheet} laid={laid} /> : <RunningHead laid={laid} />}
        <View style={page.number === 1 ? { marginTop: STRIP.gap } : {}}>
          {page.rows.some((row) => row.kind === "line") ? <TableHead sheet={sheet} laid={laid} /> : null}
        </View>
        {page.rows.map((row, i) =>
          row.kind === "line" ? (
            <Fragment key={i}>
              <Heading words={row.heading} />
              <Line row={row} sheet={sheet} laid={laid} />
            </Fragment>
          ) : (
            <Skipped key={i} row={row} sheet={sheet} laid={laid} />
          ),
        )}
        {page.closing ? <Closing sheet={sheet} laid={laid} /> : <View style={{ flexGrow: 1 }} />}
        <View
          style={{
            height: FOOTER,
            paddingTop: FOOTER - TEXT.line,
            flexDirection: "row",
            justifyContent: "space-between",
            color: PDF.ink3,
          }}
        >
          <Text>{page.foot.left}</Text>
          <Text>{page.foot.right}</Text>
        </View>
      </View>
    </Page>
  );
}

/** A <Document>. Give it to pdfBlob in the browser or renderToBuffer on the server. */
export function QuotePdf({ quote, brand }: { quote: Quote; brand: Brand }) {
  const sheet = quoteSheet(quote, brand);
  const laid = layoutQuote(sheet);
  return (
    <Document
      title={`${sheet.title}, ${sheet.seller.name}`}
      author={sheet.seller.name}
      subject={`Quote for ${sheet.parties[0].lines[0]}`}
      creator="OrderDesk Pro"
      producer="OrderDesk Pro"
      creationDate={new Date(quote.createdAt)}
      language="en-US"
    >
      {laid.pages.map((page) => (
        <Sheet key={page.number} page={page} sheet={sheet} laid={laid} />
      ))}
    </Document>
  );
}
