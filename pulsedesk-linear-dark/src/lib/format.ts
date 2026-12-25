/** One place for how numbers and times read, so every screen agrees. */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const count = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** 14200 -> "$14,200" */
export function money(value: number): string {
  return usd.format(Math.round(value));
}

/** 14200 -> "$14.2K", 1840000 -> "$1.84M". Exact below 10,000. */
export function moneyCompact(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs < 10_000) return money(value);
  if (abs < 999_500) return `${sign}$${trimZero((abs / 1000).toFixed(1))}K`;
  return `${sign}$${trimZero((abs / 1_000_000).toFixed(2))}M`;
}

export function number(value: number): string {
  return count.format(value);
}

export function percent(value: number, digits = 0): string {
  return `${value.toFixed(digits)}%`;
}

/** Signed change: 12.4 -> "+12%" */
export function delta(value: number): string {
  const rounded = Math.round(value);
  return `${rounded > 0 ? "+" : ""}${rounded}%`;
}

/** 3920 -> "3.9s", 412 -> "412ms", 192000 -> "3m 12s", 11520000 -> "3h 12m" */
export function latency(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  if (ms < MINUTE) return `${(ms / 1000).toFixed(1)}s`;
  return duration(ms);
}

/** Two units at most: "3m 12s", "3h 12m", "2d 4h" */
export function duration(ms: number): string {
  const parts: [number, string][] = [
    [Math.floor(ms / DAY), "d"],
    [Math.floor((ms % DAY) / HOUR), "h"],
    [Math.floor((ms % HOUR) / MINUTE), "m"],
    [Math.floor((ms % MINUTE) / 1000), "s"],
  ];
  const first = parts.findIndex(([n]) => n > 0);
  if (first === -1) return "0s";
  return parts
    .slice(first, first + 2)
    .filter(([n]) => n > 0)
    .map(([n, unit]) => `${n}${unit}`)
    .join(" ");
}

/** "now", "4m ago", "3h ago", "2d ago" */
export function ago(at: number, now: number): string {
  const diff = Math.max(0, now - at);
  if (diff < MINUTE) return "now";
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)}m ago`;
  if (diff < DAY) return `${Math.floor(diff / HOUR)}h ago`;
  return `${Math.floor(diff / DAY)}d ago`;
}

/** "9:00 AM" */
export function clock(at: number): string {
  return new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

/** "Thu, Jan 8" */
export function shortDate(at: number): string {
  return new Date(at).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

/** "Today", "Tomorrow", "Yesterday", otherwise "Thu, Jan 8" */
export function dayLabel(at: number, now: number): string {
  const days = Math.round((startOfDay(at) - startOfDay(now)) / DAY);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  return shortDate(at);
}

/** "Tomorrow at 9:00 AM" */
export function slotLabel(at: number, now: number): string {
  return `${dayLabel(at, now)} at ${clock(at)}`;
}

export function startOfDay(at: number): number {
  const date = new Date(at);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

export function initials(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  const first = words[0]?.[0] ?? "";
  const last = words.length > 1 ? (words[words.length - 1]?.[0] ?? "") : "";
  return (first + last).toUpperCase();
}

export function firstName(name: string): string {
  return name.split(/\s+/)[0] ?? name;
}

/** plural(1, "lead") -> "1 lead"; plural(3, "lead") -> "3 leads" */
export function plural(n: number, one: string, many = `${one}s`): string {
  return `${number(n)} ${n === 1 ? one : many}`;
}

function trimZero(value: string): string {
  return value.replace(/\.?0+$/, "");
}
