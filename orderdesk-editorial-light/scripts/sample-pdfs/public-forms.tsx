import { Page, Path, Circle, Svg, Text, View } from "@react-pdf/renderer";
import { blocks, cells } from "./body";
import { Table } from "./table";

const Rows = ({ rows, size, gap = 3 }: { rows: string[]; size: number; gap?: number }) =>
  rows.map((row) => (
    <Text key={row} style={{ fontSize: size, marginBottom: gap }}>
      {row}
    </Text>
  ));

/** The school district's word-processed request for quotation. */
export function SchoolRequest({ body }: { body: string }) {
  const [[name, address], [title, ...facts], table, [termsTitle, ...terms]] = blocks(body);
  return (
    <Page size="LETTER" style={{ padding: 58, fontFamily: "Times-Roman" }}>
      <Text style={{ fontFamily: "Times-Bold", fontSize: 16, textAlign: "center" }}>{name}</Text>
      <Text style={{ fontSize: 10.5, textAlign: "center", marginTop: 4 }}>{address}</Text>
      <View style={{ borderTop: "1.5 solid #000", borderBottom: "0.5 solid #000", height: 3, marginTop: 10 }} />
      <Text style={{ fontFamily: "Times-Bold", fontSize: 13, textAlign: "center", marginTop: 22, marginBottom: 16 }}>
        {title}
      </Text>
      <Rows rows={facts} size={11} gap={4} />
      <View style={{ height: 16 }} />
      <Table
        rows={table.map(cells)}
        columns={[{ width: 34, align: "center" }, { width: 34, align: "center" }, { width: 34, align: "center" }, {}]}
        look={{
          size: 10,
          air: 5,
          grid: "#000",
          head: { backgroundColor: "#d9d9d9" },
          headText: { fontFamily: "Times-Bold", textAlign: "center" },
        }}
      />
      <Text style={{ fontFamily: "Times-Bold", fontSize: 11, marginTop: 24, marginBottom: 6 }}>{termsTitle}</Text>
      <Rows rows={terms} size={10} gap={5} />
    </Page>
  );
}

const MAROON = "#6d1f2c";

/** The same district's purchase order, out of the business office's accounting program. */
export function SchoolOrder({ body }: { body: string }) {
  const [[name, number], parties, table, notes] = blocks(body);
  return (
    <Page size="LETTER" style={{ padding: 44, fontFamily: "Helvetica" }}>
      <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 12, color: MAROON }}>{name}</Text>
      <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 19, marginTop: 8 }}>{number}</Text>
      <View style={{ border: "1 solid #000", marginTop: 16 }}>
        {parties.map((row, index) => (
          <Text
            key={row}
            style={{ fontSize: 9.5, padding: 7, borderTop: index ? "0.6 solid #000" : undefined }}
          >
            {row}
          </Text>
        ))}
      </View>
      <View style={{ border: "1 solid #000", marginTop: 14, height: 380 }}>
        <Table
          rows={table.map(cells)}
          columns={[{ width: 36, align: "center" }, { width: 56, align: "center" }, { width: 36, align: "center" }, { width: 104 }, {}]}
          look={{
            size: 9,
            air: 6,
            under: "#c9c9c9",
            head: { backgroundColor: MAROON },
            headText: { fontFamily: "Helvetica-Bold", fontSize: 8.5, color: "#fff" },
          }}
        />
      </View>
      <View style={{ marginTop: 14 }}>
        <Rows rows={notes} size={9.5} gap={4} />
      </View>
    </Page>
  );
}

/** The village's one-page sheet, seal and all. */
export function VillageRequest({ body }: { body: string }) {
  const [[name, department, address], [title, subject], items, notes] = blocks(body);
  return (
    <Page size="LETTER" style={{ paddingVertical: 60, paddingHorizontal: 72, fontFamily: "Times-Roman" }}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Svg viewBox="0 0 64 64" style={{ width: 58, height: 58, marginRight: 18 }}>
          <Circle cx="32" cy="32" r="30" fill="none" stroke="#24432f" strokeWidth={2} />
          <Circle cx="32" cy="32" r="26" fill="none" stroke="#24432f" strokeWidth={0.8} />
          <Path d="M32 11L41 24H37L45 35H40L48 47H35V54H29V47H16L24 35H19L27 24H23Z" fill="#24432f" />
        </Svg>
        <View>
          <Text style={{ fontFamily: "Times-Bold", fontSize: 18, color: "#24432f" }}>{name}</Text>
          <Text style={{ fontSize: 11, marginTop: 4 }}>{department}</Text>
          <Text style={{ fontSize: 11, marginTop: 2 }}>{address}</Text>
        </View>
      </View>
      <Text style={{ fontFamily: "Times-Bold", fontSize: 14, marginTop: 38 }}>{title}</Text>
      <Text style={{ fontFamily: "Times-Italic", fontSize: 12, marginTop: 4, marginBottom: 20 }}>{subject}</Text>
      {items.map((item) => {
        const [letter, amount, what] = cells(item);
        return (
          <View key={item} style={{ flexDirection: "row", marginBottom: 13 }}>
            <Text style={{ fontFamily: "Times-Bold", fontSize: 11, width: 26 }}>{letter}</Text>
            <Text style={{ fontSize: 11, width: 62 }}>{amount}</Text>
            <Text style={{ fontSize: 11, width: 380 }}>{what}</Text>
          </View>
        );
      })}
      <View style={{ borderTop: "0.8 solid #24432f", marginTop: 12, paddingTop: 14 }}>
        <Rows rows={notes} size={11} gap={5} />
      </View>
    </Page>
  );
}

const TEAL = "#0e6470";

/** The hospital's purchase order. */
export function HospitalOrder({ body }: { body: string }) {
  const [[name, address], [number], facts, table] = blocks(body);
  return (
    <Page size="LETTER" style={{ fontFamily: "Helvetica" }}>
      <View style={{ backgroundColor: TEAL, height: 9 }} />
      <View style={{ paddingHorizontal: 48, paddingTop: 30 }}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Svg viewBox="0 0 48 34" style={{ width: 42, height: 30, marginRight: 12 }}>
            <Path d="M0 30C10 30 12 8 24 8C36 8 38 30 48 30" fill="none" stroke={TEAL} strokeWidth={4} />
            <Path d="M4 33C14 33 16 18 24 18C32 18 34 33 44 33" fill="none" stroke="#86b9bd" strokeWidth={3} />
          </Svg>
          <View>
            <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 13, color: TEAL }}>{name}</Text>
            <Text style={{ fontSize: 9, marginTop: 4, color: "#444" }}>{address}</Text>
          </View>
        </View>
        <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 20, marginTop: 30, marginBottom: 14 }}>{number}</Text>
        <View style={{ borderLeft: `3 solid ${TEAL}`, paddingLeft: 12, marginBottom: 24 }}>
          <Rows rows={facts} size={10} gap={5} />
        </View>
        <Table
          rows={table.map(cells)}
          columns={[{ width: 26 }, {}, { width: 40, align: "right" }, { width: 36, align: "center" }, { width: 66, align: "right" }]}
          look={{
            size: 9.5,
            air: 7,
            under: "#cfd9da",
            head: { borderBottom: `1.4 solid ${TEAL}` },
            headText: { fontFamily: "Helvetica-Bold", fontSize: 9, color: TEAL },
          }}
        />
      </View>
    </Page>
  );
}
