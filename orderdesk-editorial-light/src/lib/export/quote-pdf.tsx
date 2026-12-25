import { Document, Page, Text, View } from "@react-pdf/renderer";
import type { ReactNode } from "react";
import { FIGURES, Logo, paper, type PdfStyle } from "@/lib/export/pdf-parts";
import { PDF } from "@/lib/export/pdf-theme";
import {
  CLOSING,
  COLUMN,
  FOOTER,
  GUTTER,
  layoutQuote,
  LETTERHEAD,
  PAGE,
  PARTY,
  PARTY_WIDTH,
  ROW,
  RUNNING_HEAD,
  SIGN,
  SKIPPED,
  STRIP,
  TABLE_HEAD,
  TEXT,
  type LaidQuote,
  type LineRow,
  type QuotePage,
  type SkippedRow,
} from "@/lib/export/quote-layout";
import { pageLabel, quoteSheet, type QuoteSheet } from "@/lib/export/quote-sheet";
import type { Brand, Quote } from "@/lib/types";

/** The quote on US Letter. Pages come ready cut from quote-layout.ts. */

const strong: PdfStyle = { fontSize: TEXT.strong, fontWeight: 600 };
const figure: PdfStyle = { ...FIGURES, textAlign: "right" };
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

function Seller({ seller }: Pick<QuoteSheet, "seller">) {
  return (
    <View style={{ width: 320 }}>
      {seller.logo ? (
        <Logo src={seller.logo} />
      ) : (
        <>
          <Text style={paper.title}>{seller.name}</Text>
          <Text style={paper.quiet}>{seller.tagline}</Text>
        </>
      )}
      <Text style={paper.quiet}>
        {seller.logo ? `${seller.name}, ${seller.address}` : seller.address}
      </Text>
      <Text style={paper.quiet}>{`${seller.phone}    ${seller.email}`}</Text>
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
        <Seller seller={sheet.seller} />
        <View style={{ width: 200 }}>
          <Text style={[paper.title, right]}>{sheet.title}</Text>
          {sheet.revision ? <Text style={[paper.strong, right]}>{sheet.revision}</Text> : null}
          <Text style={[paper.quiet, right]}>{sheet.issued}</Text>
          <Text style={[paper.quiet, right]}>{`Good through ${sheet.validUntil}`}</Text>
        </View>
      </View>
      <View style={{ flexDirection: "row", marginBottom: PARTY.gap }}>
        {laid.parties.map(({ label: name, lines: [first, ...rest] }) => (
          <View key={name} style={{ width: PARTY_WIDTH }}>
            <Text style={[label, { height: PARTY.label }]}>{name}</Text>
            <Text style={paper.strong}>{first}</Text>
            <Lines lines={rest} />
          </View>
        ))}
      </View>
      <Strip
        sheet={sheet}
        cells={laid.facts.map(({ label: name, value, width }) => ({
          label: name,
          width,
          value: <Lines lines={value} style={strong} />,
        }))}
      />
    </>
  );
}

/** Boxes with their label in the corner, the way order forms have always had them. */
function Strip({
  sheet,
  cells,
  height,
}: {
  sheet: QuoteSheet;
  cells: { label: string; width: number; value: ReactNode }[];
  height?: number;
}) {
  const { label, hairline } = inksOf(sheet);
  return (
    <View style={[hairline, { flexDirection: "row", borderWidth: ROW.rule, height }]}>
      {cells.map(({ label: name, width, value }, i) => (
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
          {value}
        </View>
      ))}
    </View>
  );
}

function RunningHead({ sheet }: { sheet: QuoteSheet }) {
  return (
    <View
      style={{
        height: RUNNING_HEAD,
        flexDirection: "row",
        justifyContent: "space-between",
        color: PDF.ink2,
      }}
    >
      <Text>{sheet.seller.name}</Text>
      <Text>{`${sheet.title} for ${sheet.parties[0].lines[0]}, continued`}</Text>
    </View>
  );
}

function TableHead({ sheet }: { sheet: QuoteSheet }) {
  const { label, rule } = inksOf(sheet);
  const cell = (width: number, more: PdfStyle = {}): PdfStyle => ({ ...label, width, ...more });
  const right: PdfStyle = { textAlign: "right" };
  return (
    <View
      style={[rule, { height: TABLE_HEAD, paddingTop: 4, flexDirection: "row", borderBottomWidth: ROW.rule }]}
    >
      <Text style={cell(COLUMN.position)}> </Text>
      <Text style={cell(COLUMN.item)}>Item</Text>
      <Text style={cell(COLUMN.availability)}>Availability</Text>
      <Text style={cell(COLUMN.qty, right)}>Qty</Text>
      <Text style={cell(COLUMN.uom, { paddingLeft: COLUMN.uomGap })}>Unit</Text>
      <Text style={cell(COLUMN.price, right)}>Price</Text>
      <Text style={cell(COLUMN.extended, right)}>Extended</Text>
    </View>
  );
}

function Line({ row, sheet }: { row: LineRow; sheet: QuoteSheet }) {
  const { label, hairline } = inksOf(sheet);
  const { line } = row;
  return (
    <View style={[hairline, { height: row.height, paddingTop: ROW.pad, borderBottomWidth: ROW.rule }]}>
      <View style={{ flexDirection: "row" }}>
        <Text style={[FIGURES, label, beside, { width: COLUMN.position }]}>{line.position}</Text>
        <View style={{ width: COLUMN.item, paddingRight: GUTTER }}>
          <Text>
            <Text style={strong}>{row.mpn.join("\n")}</Text>
            <Text style={paper.quiet}>{`${row.brandBeside ? "   " : "\n"}${row.brand.join("\n")}`}</Text>
          </Text>
          <Lines lines={row.description} />
        </View>
        <Lines
          lines={row.availability}
          style={{ ...beside, width: COLUMN.availability, paddingRight: GUTTER }}
        />
        <Text style={[figure, beside, { width: COLUMN.qty }]}>{line.qty}</Text>
        <Text style={[beside, { width: COLUMN.uom, paddingLeft: COLUMN.uomGap }]}>{line.uom}</Text>
        <Text style={[figure, beside, { width: COLUMN.price }]}>{line.price}</Text>
        <Text style={[figure, beside, { width: COLUMN.extended }]}>{line.extended}</Text>
      </View>
      {row.note.length > 0 ? (
        <Lines lines={row.note} style={{ marginLeft: COLUMN.position, color: PDF.ink2 }} />
      ) : null}
    </View>
  );
}

function Skipped({ row, sheet }: { row: SkippedRow; sheet: QuoteSheet }) {
  return (
    <>
      {row.heading ? (
        <Text style={[paper.strong, { height: SKIPPED.heading, paddingTop: 8 }]}>{row.heading}</Text>
      ) : null}
      <View
        style={[
          inksOf(sheet).hairline,
          { height: row.height, paddingTop: ROW.pad, borderBottomWidth: ROW.rule, flexDirection: "row" },
        ]}
      >
        <Lines
          lines={row.text}
          style={{
            width: COLUMN.item,
            marginLeft: COLUMN.position,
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
      <Strip
        sheet={sheet}
        height={SIGN.height}
        cells={SIGN.boxes.map(({ label, width }) => ({
          label,
          width,
          value: label === "PO number" && sheet.po ? <Text style={strong}>{sheet.po}</Text> : null,
        }))}
      />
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
        {page.number === 1 ? <Opening sheet={sheet} laid={laid} /> : <RunningHead sheet={sheet} />}
        <View style={page.number === 1 ? { marginTop: STRIP.gap } : {}}>
          <TableHead sheet={sheet} />
        </View>
        {page.rows.map((row, i) =>
          row.kind === "line" ? (
            <Line key={i} row={row} sheet={sheet} />
          ) : (
            <Skipped key={i} row={row} sheet={sheet} />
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
          <Text>{sheet.seller.name}</Text>
          <Text>{pageLabel(sheet, page.number, page.of)}</Text>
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
