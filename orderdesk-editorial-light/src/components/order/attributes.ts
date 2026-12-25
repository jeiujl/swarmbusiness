import type { Attrs, Sku } from "@/lib/types";

const asIs = (value: string) => value;

/** Attributes in the words of the counter, for telling two similar items apart. */
const SAY: Record<keyof Attrs, (value: string) => string> = {
  amps: (v) => `${v} A`,
  poles: (v) => `${v}-pole`,
  volts: (v) => `${v} V`,
  coil: (v) => `${v} V coil`,
  mfd: (v) => `${v} MFD`,
  hp: (v) => `${v} HP`,
  rpm: (v) => `${v} RPM`,
  phase: (v) => `${v}-phase`,
  awg: (v) => `${v} AWG`,
  cable: asIs,
  stranding: asIs,
  size: (v) => `${v} in`,
  dims: asIs,
  lengthFt: (v) => `${v} ft`,
  color: asIs,
  material: asIs,
  merv: (v) => `MERV ${v}`,
  refrigerant: asIs,
  weightLb: (v) => `${v} lb`,
  family: (v) => `${v} family`,
  shape: asIs,
  gang: (v) => `${v}-gang`,
  code: asIs,
};

/** The attributes on which these items do not agree, in words, one list per item. */
export function differences(skus: Sku[]): string[][] {
  const keys = (Object.keys(SAY) as (keyof Attrs)[]).filter(
    (key) => new Set(skus.map((sku) => String(sku.attrs[key] ?? ""))).size > 1,
  );
  return skus.map(({ attrs }) =>
    keys.flatMap((key) => (attrs[key] === undefined ? [] : [SAY[key](String(attrs[key]))])),
  );
}
