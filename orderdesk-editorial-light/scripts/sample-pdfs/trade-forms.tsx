import { Page, Path, Polygon, Svg, Text, View } from "@react-pdf/renderer";
import { blocks, cells } from "./body";
import { Table } from "./table";

/** The other distributor's quotation, the one the customer wants beaten. */
export function RivalQuote({ body }: { body: string }) {
  const [[name, numbers], who, table, [total, terms]] = blocks(body);
  const orange = "#c4541a";
  const [quote, page] = cells(numbers);
  const [totalLabel, amount] = cells(total);
  return (
    <Page size="LETTER" style={{ padding: 46, fontFamily: "Helvetica" }}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Svg viewBox="0 0 40 40" style={{ width: 34, height: 34, marginRight: 10 }}>
          <Path d="M20 38V22M20 22L8 4M20 22L32 4M20 22V6" stroke={orange} strokeWidth={5} fill="none" />
        </Svg>
        <Text style={{ fontFamily: "Helvetica-BoldOblique", fontSize: 17, color: "#333" }}>{name}</Text>
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", backgroundColor: orange, marginTop: 14, padding: 7 }}>
        <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 11, color: "#fff" }}>{quote}</Text>
        <Text style={{ fontSize: 9, color: "#fff", marginTop: 1 }}>{page}</Text>
      </View>
      <View style={{ marginTop: 16, marginBottom: 18 }}>
        {who.map((row) => (
          <Text key={row} style={{ fontSize: 10, marginBottom: 4 }}>
            {row}
          </Text>
        ))}
      </View>
      <Table
        rows={table.map(cells)}
        columns={[
          { width: 26 }, { width: 34, align: "right" }, { width: 128 }, {}, { width: 60, align: "right" }, { width: 60, align: "right" },
        ]}
        look={{
          size: 9,
          air: 5.5,
          stripe: "#f6eee9",
          head: { borderBottom: `1 solid ${orange}`, borderTop: `1 solid ${orange}` },
          headText: { fontFamily: "Helvetica-Bold" },
        }}
      />
      <View style={{ flexDirection: "row", justifyContent: "flex-end", borderTop: `1 solid ${orange}`, paddingTop: 8, paddingRight: 5 }}>
        <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 10, marginRight: 26 }}>{totalLabel}</Text>
        <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 10 }}>{amount}</Text>
      </View>
      <Text style={{ fontSize: 8.5, color: "#555", marginTop: 34 }}>{terms}</Text>
    </Page>
  );
}

/** The food plant's requisition, printed out of its maintenance system. */
export function PlantRequisition({ body }: { body: string }) {
  const [[plant, number, warning], facts, [noSubs], table, [ship]] = blocks(body);
  return (
    <Page size="LETTER" style={{ padding: 40, fontFamily: "Helvetica" }}>
      <View style={{ border: "1 solid #000", padding: 12 }}>
        <Text style={{ fontSize: 9 }}>{plant}</Text>
        <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 15, marginTop: 6 }}>{number}</Text>
        <Text style={{ fontFamily: "Helvetica-Oblique", fontSize: 9, marginTop: 5 }}>{warning}</Text>
      </View>
      <View style={{ borderLeft: "1 solid #000", borderRight: "1 solid #000", borderBottom: "1 solid #000", padding: 12 }}>
        {facts.map((row) => (
          <Text key={row} style={{ fontSize: 9.5, marginBottom: 4 }}>
            {row}
          </Text>
        ))}
      </View>
      <View style={{ border: "2 solid #000", padding: 9, marginVertical: 18 }}>
        <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 10 }}>{noSubs}</Text>
      </View>
      <Table
        rows={table.map(cells)}
        columns={[{ width: 38 }, { width: 76 }, { width: 84 }, {}, { width: 36, align: "right" }, { width: 34, align: "center" }]}
        look={{
          size: 9.5,
          air: 6,
          grid: "#8a8a8a",
          head: { backgroundColor: "#e4e4e4" },
          headText: { fontFamily: "Helvetica-Bold", fontSize: 8.5 },
        }}
      />
      <Text style={{ fontSize: 9.5, marginTop: 18 }}>{ship}</Text>
    </Page>
  );
}

/** Forty rows straight out of the electrical contractor's estimating program. */
export function EstimatorList({ body }: { body: string }) {
  const [[name, list, ...facts], table] = blocks(body);
  const navy = "#1b2a49";
  return (
    <Page size="LETTER" style={{ paddingHorizontal: 44, paddingVertical: 34, fontFamily: "Helvetica" }}>
      <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 6 }}>
        <Svg viewBox="0 0 30 40" style={{ width: 20, height: 27, marginRight: 9 }}>
          <Polygon points="18,0 2,23 13,23 10,40 28,15 16,15" fill={navy} />
        </Svg>
        <View>
          <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 15, color: navy }}>{name}</Text>
          <Text style={{ fontSize: 10.5, marginTop: 3 }}>{list}</Text>
        </View>
      </View>
      {facts.map((row) => (
        <Text key={row} style={{ fontSize: 9, marginBottom: 2.5 }}>
          {row}
        </Text>
      ))}
      <View style={{ height: 6 }} />
      <Table
        rows={table.map(cells)}
        columns={[{ width: 34, align: "right" }, { width: 48, align: "right" }, { width: 40, align: "center" }, {}]}
        look={{
          size: 8.5,
          air: 2.6,
          stripe: "#eef1f6",
          head: { backgroundColor: navy },
          headText: { fontFamily: "Helvetica-Bold", color: "#fff" },
        }}
      />
    </Page>
  );
}

/** The panel shop's bill of material, framed like the drawing it belongs to. */
export function PanelMaterial({ body }: { body: string }) {
  const [[name, bill, what], [noSubs], table, [order]] = blocks(body);
  const zones = [1, 2, 3, 4, 5];
  return (
    <Page size="LETTER" orientation="landscape" style={{ padding: 26, fontFamily: "Helvetica" }}>
      <Svg viewBox="-1 -1 742 562" style={{ position: "absolute", top: 26, left: 26, width: 740, height: 560 }}>
        <Path d="M0 0H740V560H0ZM10 10H730V550H10Z" stroke="#000" strokeWidth={1} fill="none" />
        {zones.map((zone) => (
          <Path key={zone} d={`M${zone * 123} 0V10M${zone * 123} 550V560`} stroke="#000" strokeWidth={0.8} />
        ))}
        {zones.slice(0, 3).map((zone) => (
          <Path key={zone} d={`M0 ${zone * 140}H10M730 ${zone * 140}H740`} stroke="#000" strokeWidth={0.8} />
        ))}
      </Svg>
      <View style={{ paddingHorizontal: 34, paddingTop: 30 }}>
        <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 18 }}>{name}</Text>
        <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 11, marginTop: 6 }}>{bill}</Text>
        <Text style={{ fontSize: 10, marginTop: 5 }}>{what}</Text>
        <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 10, marginTop: 14, marginBottom: 12 }}>{noSubs}</Text>
        <Table
          rows={table.map(cells)}
          columns={[{ width: 48 }, { width: 92 }, { width: 104 }, {}, { width: 50, align: "right" }]}
          look={{
            size: 10,
            air: 6.5,
            grid: "#000",
            headText: { fontFamily: "Helvetica-Bold", fontSize: 9 },
          }}
        />
        <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 11, marginTop: 20 }}>{order}</Text>
      </View>
    </Page>
  );
}

/** The mechanical contractor's submittal cover, by spec section. */
export function SubmittalCover({ body }: { body: string }) {
  const [[name, submittal, project], [basis], table] = blocks(body);
  const blue = "#2b4c6f";
  return (
    <Page size="LETTER" style={{ fontFamily: "Helvetica", flexDirection: "row" }}>
      <View style={{ width: 20, backgroundColor: blue }} />
      <View style={{ flexGrow: 1, flexBasis: 0, paddingHorizontal: 34, paddingTop: 44 }}>
        <Svg viewBox="0 0 120 30" style={{ width: 96, height: 24, marginBottom: 8 }}>
          <Path d="M0 30L24 8L38 20L62 0L88 24L98 16L120 30Z" fill={blue} />
        </Svg>
        <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 14, color: blue }}>{name}</Text>
        <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 21, marginTop: 34 }}>{submittal}</Text>
        <Text style={{ fontSize: 11, marginTop: 8 }}>{project}</Text>
        <Text style={{ fontSize: 9, color: "#555", marginTop: 26, marginBottom: 14 }}>{basis}</Text>
        <Table
          rows={table.map(cells)}
          columns={[{ width: 64 }, {}, { width: 34, align: "right" }]}
          look={{
            size: 9.5,
            air: 8,
            under: "#c8d1da",
            head: { borderBottom: `1.4 solid ${blue}` },
            headText: { fontFamily: "Helvetica-Bold", color: blue },
          }}
        />
      </View>
    </Page>
  );
}

/** A service van's restock sheet, printed from a spreadsheet with the gridlines on. */
export function VanRestock({ body }: { body: string }) {
  const [[name, title, ...people], table] = blocks(body);
  return (
    <Page size="LETTER" style={{ padding: 50, fontFamily: "Helvetica" }}>
      <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 13 }}>{name}</Text>
      <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 10, marginTop: 5, marginBottom: 8 }}>{title}</Text>
      {people.map((row) => (
        <Text key={row} style={{ fontSize: 10, marginBottom: 3 }}>
          {row}
        </Text>
      ))}
      <View style={{ height: 10 }} />
      <Table
        rows={table.map(cells)}
        columns={[{ width: 92 }, {}, { width: 60, align: "right" }, { width: 50, align: "right" }]}
        look={{
          size: 10,
          air: 3.5,
          grid: "#b5b5b5",
          head: { backgroundColor: "#d5e5cf" },
          headText: { fontFamily: "Helvetica-Bold" },
        }}
      />
    </Page>
  );
}
