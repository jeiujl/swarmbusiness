const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** "$17,175" */
export function money(amount: number): string {
  const rounded = Math.round(amount);
  return `${rounded < 0 ? "-" : ""}$${whole.format(Math.abs(rounded))}`;
}

/** "1,284" */
export function count(value: number): string {
  return whole.format(value);
}

/** "60%" from 0.597. A zero denominator upstream should pass 0, never NaN. */
export function percent(ratio: number): string {
  return `${Math.round((Number.isFinite(ratio) ? ratio : 0) * 100)}%`;
}

/** plural(1, "job") is "1 job"; plural(3, "job") is "3 jobs". */
export function plural(value: number, one: string, many = `${one}s`): string {
  return `${count(value)} ${value === 1 ? one : many}`;
}
