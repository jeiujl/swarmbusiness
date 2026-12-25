import { USE_IDS, type UseId } from "@/lib/types";

export interface LinkedSelection {
  neighborhoodId: string | null;
  vacancyId: string | null;
  activeUse: UseId | null;
}

/** What a link points at, or null when it names nothing. Ids are not checked against a dataset. */
export function readSelection(search: string): LinkedSelection | null {
  const params = new URLSearchParams(search);
  const vacancyId = params.get("v") || null;
  const neighborhoodId = params.get("n") || null;
  if (!vacancyId && !neighborhoodId) return null;
  const use = USE_IDS.find((id) => id === params.get("use")) ?? null;
  return { vacancyId, neighborhoodId, activeUse: vacancyId ? use : null };
}

/** The query string with the selection in it. Other parameters stay as they are. */
export function writeSelection(search: string, selection: LinkedSelection): string {
  const { vacancyId, neighborhoodId, activeUse } = selection;
  const params = new URLSearchParams(search);
  /* A storefront says which neighborhood it is in, so its link stays short. */
  const entries: [string, string | null][] = [
    ["n", vacancyId ? null : neighborhoodId],
    ["v", vacancyId],
    ["use", vacancyId ? activeUse : null],
  ];
  for (const [name, value] of entries) {
    if (value) params.set(name, value);
    else params.delete(name);
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}
