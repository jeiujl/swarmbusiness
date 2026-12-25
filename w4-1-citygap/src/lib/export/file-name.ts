function slug(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** The local calendar day, so an export made in the evening is not dated tomorrow. */
function isoDay(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** ("leaderboard", "Toronto", …) → "citygap-toronto-leaderboard-2026-03-14.csv" */
export function csvFileName(subject: string, city: string, date: Date): string {
  return `${["citygap", slug(city), slug(subject), isoDay(date)].filter(Boolean).join("-")}.csv`;
}
