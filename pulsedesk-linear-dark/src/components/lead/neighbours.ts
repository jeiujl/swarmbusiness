import { useEffect, useState } from "react";
import type { Lead } from "@/lib/types";

export interface Neighbours {
  /** 1 for the first. */
  position: number;
  count: number;
  previous: string | undefined;
  next: string | undefined;
}

/** Ids in the order of the list someone last looked at. */
let lastList: readonly string[] = [];

/** Used by every list of contacts, so that "next" on a contact's page follows its order. */
export function useRememberList(leadIds: readonly string[]): void {
  useEffect(() => {
    lastList = leadIds;
  }, [leadIds]);
}

/** The list someone came from, or everyone when this contact was not in it. */
export function listAround(
  leadId: string,
  everyone: readonly string[],
  list: readonly string[],
): readonly string[] {
  const known = new Set(everyone);
  const shown = list.filter((id) => known.has(id));
  return shown.includes(leadId) ? shown : everyone;
}

/** Who comes before and after this contact. Fixed while the page is open, whatever happens to the list. */
export function useNeighbours(leadId: string, leads: readonly Lead[]): Neighbours {
  const [list] = useState(() => {
    const latest = [...leads].sort((a, b) => b.lastActivityAt - a.lastActivityAt);
    return listAround(
      leadId,
      latest.map(({ id }) => id),
      lastList,
    );
  });
  useRememberList(list);
  const at = list.indexOf(leadId);
  return { position: at + 1, count: list.length, previous: list[at - 1], next: list[at + 1] };
}
