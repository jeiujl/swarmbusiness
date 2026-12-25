import { Document, Image as Picture, Page, StyleSheet, Text, View, type Styles } from "@react-pdf/renderer";
import type { ReactNode } from "react";
import { formInks } from "@/lib/export/color";
import { PDF } from "@/lib/export/pdf-theme";
import { oneLine, printable, textWidth } from "@/lib/export/text-fit";
import type { Brand } from "@/lib/types";

/**
 * The pieces every OrderDesk document is made of. They work in the browser and
 * in Node: register the fonts first (see pdf-theme.ts), then render.
 *
 *   <PaperDocument title="Business case" brand={brand}>
 *     <Letterhead brand={brand} title="Business case" lines={["January 12, 2027"]} />
 *     <Heading>What a year is worth</Heading>
 *     <Paragraph>...</Paragraph>
 *     <DataTable columns={...} rows={...} total={...} />
 *   </PaperDocument>
 *
 * Sizes are points. Nothing here is under 9, which is 12 pixels.
 */

export type PdfStyle = Styles[string];

/** Digits of equal width, for anything that lines up in a column, drawn in a little because they are cut wide. */
export const FIGURES: PdfStyle = { fontFeatureSettings: ["tnum"], letterSpacing: -0.25 };

const ITALIC: PdfStyle = { fontStyle: "italic" };

const PAPER = { side: 45, top: 36, bottom: 58 } as const;

/** Content width of a Letter page in points. */
export const PAPER_WIDTH = 612 - 2 * PAPER.side;

export const paper = StyleSheet.create({
  page: {
    fontFamily: PDF.family,
    fontSize: 9,
    lineHeight: "12pt",
    color: PDF.ink,
    paddingTop: PAPER.top,
    paddingBottom: PAPER.bottom,
    paddingHorizontal: PAPER.side,
  },
  quiet: { color: PDF.ink2 },
  label: { color: PDF.ink3 },
  strong: { fontWeight: 600 },
  title: { fontSize: 16, lineHeight: "20pt", fontWeight: 600, letterSpacing: -0.2 },
  heading: { fontSize: 12, lineHeight: "16pt", fontWeight: 600, letterSpacing: -0.1 },
});

/** Letter pages with a running footer. Content flows over as many pages as it needs. */
export function PaperDocument({
  title,
  brand,
  footer,
  children,
}: {
  title: string;
  brand: Pick<Brand, "name">;
  /** Left side of the footer. Defaults to the company name. */
  footer?: string;
  children: ReactNode;
}) {
  return (
    <Document title={title} author={brand.name} creator="OrderDesk Pro" producer="OrderDesk Pro" language="en-US">
      <Page size="LETTER" style={paper.page}>
        {children}
        <PageFooter left={footer ?? brand.name} title={title} />
      </Page>
    </Document>
  );
}

/** Repeats at the foot of every page: who it is from, what it is, and which page. */
export function PageFooter({ left, title }: { left: string; title: string }) {
  const name = printable(title);
  const room = PAPER_WIDTH - textWidth(`${name}, page 88 of 88`, 9) - 16;
  return (
    <View
      fixed
      style={{
        position: "absolute",
        left: PAPER.side,
        right: PAPER.side,
        bottom: 28,
        flexDirection: "row",
        justifyContent: "space-between",
        color: PDF.ink3,
        // Text with a render prop is styled twice, and the page's 12pt would be multiplied by the size the second time.
        lineHeight: 0,
      }}
    >
      <Text>{oneLine(printable(left), room, 9)}</Text>
      <Text
        style={FIGURES}
        render={({ pageNumber, totalPages }) => `${name}, page ${pageNumber} of ${totalPages}`}
      />
    </View>
  );
}

/** The company's logo at letterhead size, at the left whatever its shape. */
export const Logo = ({ src }: { src: string }) => (
  <Picture
    src={src}
    style={{ height: 38, maxWidth: 210, marginBottom: 4, objectFit: "contain", objectPosition: "0 0" }}
  />
);

/** The seller on the left, what this document is on the right, and a rule in the accent colour. */
export function Letterhead({
  brand,
  title,
  lines,
}: {
  brand: Pick<Brand, "name" | "tagline" | "address" | "phone" | "email" | "accent" | "logo">;
  title: string;
  /** Under the title: a date, a period, who it was prepared for. */
  lines: string[];
}) {
  const address = brand.address.filter(Boolean).join(", ");
  const contact = [brand.phone, brand.email].filter(Boolean).map(printable).join("   ");
  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "space-between",
        paddingBottom: 10,
        marginBottom: 10,
        borderBottomWidth: 1.5,
        borderBottomColor: formInks(brand.accent).accent,
      }}
    >
      <View style={{ width: 310 }}>
        {brand.logo ? (
          <Logo src={brand.logo} />
        ) : (
          <>
            <Text style={paper.title}>{printable(brand.name)}</Text>
            <Text style={paper.quiet}>{printable(brand.tagline)}</Text>
          </>
        )}
        <Text style={paper.quiet}>
          {printable(brand.logo ? [brand.name, address].filter(Boolean).join(", ") : address)}
        </Text>
        <Text style={paper.quiet}>{contact}</Text>
      </View>
      <View style={{ width: 200, alignItems: "flex-end" }}>
        <Text style={[paper.title, { textAlign: "right" }]}>{printable(title)}</Text>
        {lines.map((line) => (
          <Text key={line} style={[paper.quiet, { textAlign: "right" }]}>
            {printable(line)}
          </Text>
        ))}
      </View>
    </View>
  );
}

/** A section heading. Stays with what follows it. */
export function Heading({ children, note }: { children: string; note?: string }) {
  return (
    <View style={{ marginTop: 14, marginBottom: 5 }} minPresenceAhead={60}>
      <Text style={paper.heading}>{printable(children)}</Text>
      {note ? <Text style={[paper.quiet, { marginTop: 1, maxWidth: 420 }]}>{printable(note)}</Text> : null}
    </View>
  );
}

/** Short points, one under the other. */
export function Bullets({ items }: { items: string[] }) {
  return (
    <View style={{ marginBottom: 6 }}>
      {items.map((item) => (
        <View key={item} style={{ flexDirection: "row", marginBottom: 2 }} wrap={false}>
          <Text style={[paper.label, { width: 11 }]}>{"\u2022"}</Text>
          <Text style={{ flex: 1, maxWidth: 480 }}>{printable(item)}</Text>
        </View>
      ))}
    </View>
  );
}

export function Paragraph({ children, quiet = false }: { children: string; quiet?: boolean }) {
  return (
    <Text
      style={[{ fontSize: 10, lineHeight: "14pt", marginBottom: 6, maxWidth: 440 }, quiet ? paper.quiet : {}]}
      orphans={2}
      widows={2}
    >
      {printable(children)}
    </Text>
  );
}

/** Two to four figures that answer the question the document was opened for, as large as the widest allows. */
export function KeyFigures({ items }: { items: { label: string; value: string; note?: string }[] }) {
  const room = PAPER_WIDTH / items.length - 24;
  const widest = Math.max(...items.map(({ value }) => textWidth(printable(value), 1, 600)));
  const fontSize = Math.min(16, room / widest);
  return (
    <View style={{ flexDirection: "row", marginTop: 4, marginBottom: 8 }} wrap={false}>
      {items.map(({ label, value, note }, i) => (
        <View
          key={label}
          style={{
            flex: 1,
            paddingRight: 12,
            paddingLeft: i === 0 ? 0 : 12,
            borderLeftWidth: i === 0 ? 0 : 0.75,
            borderLeftColor: PDF.line,
          }}
        >
          <Text style={paper.label}>{printable(label)}</Text>
          <Text style={{ fontSize, lineHeight: "21pt", fontWeight: 600, letterSpacing: -0.2 }}>
            {printable(value)}
          </Text>
          {note ? <Text style={paper.quiet}>{printable(note)}</Text> : null}
        </View>
      ))}
    </View>
  );
}

export interface PdfColumn<Row> {
  header: string;
  /** Each line of it stands apart from the next. */
  value: (row: Row) => string;
  /** A second, quieter line. */
  under?: (row: Row) => string | undefined;
  /** Someone's own words, which are set in italics. */
  said?: (row: Row) => boolean | undefined;
  /** Share of the table's width, as with CSS flex. Defaults to 1. */
  flex?: number;
  align?: "left" | "right";
  strong?: boolean;
}

/**
 * A ruled table. Rows never split across pages, and the header row comes back
 * at the top of each page. Give total one entry per column, or leave it out.
 */
export function DataTable<Row>({
  columns,
  rows,
  total,
  empty = "Nothing in this period.",
}: {
  columns: PdfColumn<Row>[];
  rows: Row[];
  total?: string[];
  /** Said in place of the rows when there are none. */
  empty?: string;
}) {
  const cell = ({ flex = 1, align = "left" }: PdfColumn<Row>, at: number) =>
    ({
      flexGrow: flex,
      flexShrink: 1,
      flexBasis: 0,
      textAlign: align,
      paddingRight: at === columns.length - 1 ? 0 : 5,
      paddingLeft: at === 0 ? 0 : 5,
    }) as const;
  const line = { flexDirection: "row", paddingVertical: 4, borderBottomWidth: 0.75, borderBottomColor: PDF.line } as const;

  return (
    <View style={{ marginBottom: 6 }}>
      <View fixed style={[line, { borderBottomColor: PDF.ink3 }]}>
        {columns.map((column, at) => (
          <Text key={column.header} style={[cell(column, at), paper.label]}>
            {printable(column.header)}
          </Text>
        ))}
      </View>
      {rows.length === 0 ? <Text style={[paper.quiet, { paddingVertical: 6 }]}>{empty}</Text> : null}
      {rows.map((row, i) => (
        // The last row stays with the total, which would mean nothing alone on a new page.
        <View key={i} style={line} wrap={false} minPresenceAhead={total && i === rows.length - 1 ? 21 : 0}>
          {columns.map((column, at) => {
            const under = column.under?.(row);
            const style = [
              column.align === "right" ? FIGURES : {},
              column.strong ? paper.strong : {},
              column.said?.(row) ? ITALIC : {},
            ];
            return (
              <View key={column.header} style={cell(column, at)}>
                {column.value(row).split("\n").map((line, n) => (
                  <Text key={n} style={[...style, { marginTop: n > 0 ? 3 : 0 }]}>
                    {printable(line)}
                  </Text>
                ))}
                {under ? <Text style={paper.quiet}>{printable(under)}</Text> : null}
              </View>
            );
          })}
        </View>
      ))}
      {total && rows.length > 0 ? (
        <View style={[line, paper.strong, { borderBottomWidth: 0 }]} wrap={false}>
          {columns.map((column, at) => (
            <Text key={column.header} style={[cell(column, at), column.align === "right" ? FIGURES : {}]}>
              {printable(total[at] ?? "")}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Small print: sources, assumptions, what was left out. Kept together. */
export function Notes({ items }: { items: string[] }) {
  return (
    <View style={{ marginTop: 8, paddingTop: 6, borderTopWidth: 0.75, borderTopColor: PDF.line }} wrap={false}>
      {items.map((item) => (
        <Text key={item} style={[paper.quiet, { marginBottom: 2, maxWidth: 460 }]}>
          {printable(item)}
        </Text>
      ))}
    </View>
  );
}
