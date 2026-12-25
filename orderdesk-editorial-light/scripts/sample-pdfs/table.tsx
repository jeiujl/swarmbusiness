import { Text, View } from "@react-pdf/renderer";
import type { ComponentProps } from "react";

export type Style = Exclude<ComponentProps<typeof View>["style"], undefined>;

export interface Column {
  /** Points. Leave it out for the column that takes what is left. */
  width?: number;
  align?: "left" | "center" | "right";
}

export interface TableLook {
  size: number;
  /** Space above and below the words. */
  air: number;
  /** Colour of lines round every cell. */
  grid?: string;
  /** Colour of a line under every row. */
  under?: string;
  /** Background of every other row. */
  stripe?: string;
  row?: Style;
  head?: Style;
  headText?: Style;
}

/** One row of the text becomes one row on the page, in the same order. */
export function Table({ rows, columns, look }: { rows: string[][]; columns: Column[]; look: TableLook }) {
  const line = (color?: string) => (color ? `0.6 solid ${color}` : undefined);
  return (
    <View style={look.grid ? { border: line(look.grid), borderBottom: 0 } : {}}>
      {rows.map((row, index) => (
        <View
          key={index}
          style={[
            { flexDirection: "row", alignItems: "stretch" },
            look.under ? { borderBottom: line(look.under) } : {},
            look.stripe && index > 0 && index % 2 === 0 ? { backgroundColor: look.stripe } : {},
            look.row ?? {},
            index === 0 ? (look.head ?? {}) : {},
          ].flat() as Style}
        >
          {columns.map((column, at) => (
            <View
              key={at}
              style={{
                width: column.width,
                flexGrow: column.width ? 0 : 1,
                flexBasis: column.width ? undefined : 0,
                paddingHorizontal: 5,
                paddingVertical: look.air,
                borderRight: at < columns.length - 1 ? line(look.grid) : undefined,
                borderBottom: line(look.grid),
              }}
            >
              <Text
                style={[
                  { fontSize: look.size, textAlign: column.align ?? "left" },
                  index === 0 ? (look.headText ?? {}) : {},
                ].flat() as Style}
              >
                {row[at] ?? ""}
              </Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}
